"""Private preferences and self-contained planner assets."""
import json
from pathlib import Path
import re
import tempfile
import unittest
from unittest.mock import patch

from main import App, FILES, ROOT
from network import Problem
from selftest import local_endpoint

class LocalWorkspace(unittest.IsolatedAsyncioTestCase):
    async def test_templates_survive_a_new_port_without_leaking_to_the_fleet(self):
        with tempfile.TemporaryDirectory() as tmp, patch('profile_store.path', return_value=Path(tmp)/'local.json'):
            config=[dict(name='Template',groups=[dict(id='g0',name='Idris-M',type=0,slots=[])],
                         ships=[dict(id='s0',g='g0',name='Idris-M')])]
            app=App()
            try:
                await app.command(dict(op='saveSetting',key='templates',value=config))
                await app.command(dict(op='saveSetting',key='photo',value='data:image/png;base64,QUJD'))
                await app.command(dict(op='create',title='Flight',name='Captain',training=True,address=local_endpoint()))
                with self.assertRaises((ValueError,Problem)):
                    await app.command(dict(op='saveSetting',key='templates',value=[dict(config[0],people=[])]))
                with self.assertRaises((ValueError,Problem)):
                    await app.command(dict(op='saveSetting',key='phrase',value='test-only'))
                self.assertNotIn('QUJD',json.dumps(app.snapshot()))
                self.assertNotIn('Template',json.dumps(app.f.state))
                self.assertNotIn('Captain',(Path(tmp)/'local.json').read_text())
                other=App()
                try:
                    self.assertEqual(other.settings['templates'],config)
                    self.assertNotEqual(app.prefix,other.prefix)
                    self.assertIsNone(other.f)
                finally:
                    other.close()
            finally:
                app.close()

    def test_self_contained_catalog(self):
        script=(ROOT/'planner.js').read_text(encoding='utf8')
        for variable,count,example in [('catalog',272,'Idris-M'),('ground11',47,'Nova')]:
            data=json.loads(re.search(r'^const '+variable+r'=(.*)$',script,re.M)[1])
            self.assertEqual(len(data),count)
            self.assertIn(example,data)
            self.assertTrue(all('pic' not in row for row in data.values()))
        self.assertNotIn('art/',script)
        self.assertFalse(any(name.startswith('art/') for name in FILES))
        self.assertNotIn('<img ',script)
        self.assertIn('roleCard({name,ground:true})',script)
        self.assertIn('icon11(s,50)',script)
        self.assertIn('public_schematics.css',FILES)
        self.assertIn('public_schematics.css',(ROOT/'fleet.html').read_text(encoding='utf8'))
        style=(ROOT/'public_schematics.css').read_text(encoding='utf8')
        self.assertIn('.wlSchema',style)
        self.assertNotIn('url(',style)
        for name,(path,kind) in FILES.items():
            self.assertTrue((ROOT/path).is_file(),name)
            self.assertFalse(path.endswith(('.py','.pem','.key')))
        for html in ('fleet.html','index.html'):
            src=(ROOT/html).read_text(encoding='utf8')
            for name in re.findall(r'<(?:script|link) [^>]*(?:src|href)="([^"]+)"',src):
                if not name.startswith('data:'):
                    self.assertIn(name,FILES)
