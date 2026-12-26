"""Language preference, offline assets and command display on different PCs."""
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import re
from main import App, ROOT
from network import Problem
from instruments import LANGUAGE, hud_frame, _WORDS
import panorama

ORDER=['en','de','ru','fr','es','zh','ja','it','pt','nl']

class LanguageChecks(unittest.IsolatedAsyncioTestCase):
    async def test_language_is_local_and_survives_restart(self):
        with tempfile.TemporaryDirectory() as tmp, patch('profile_store.path',return_value=Path(tmp)/'profile.json'):
            app=App()
            self.addCleanup(app.close)
            self.assertEqual(app.lang,'en')
            for code in ORDER:
                await app.command(dict(op='update',lang=code))
                await app.command(dict(op='saveSetting',key='lang',value=code))
                other=App()
                try:
                    self.assertEqual(other.lang,code)
                finally:
                    other.close()
            for payload in [dict(op='update',lang='xx'),dict(op='saveSetting',key='lang',value='xx')]:
                with self.assertRaises(Problem):
                    await app.command(payload)
            (Path(tmp)/'profile.json').write_text('{"lang":"unknown","symbols":1}')
            fresh=App()
            self.addCleanup(fresh.close)
            self.assertEqual(fresh.lang,'en')
            self.assertEqual(fresh.settings['symbols'],1)

    def test_select_order_and_complete_tables(self):
        header=(ROOT/'index.html').read_text(encoding='utf8')
        self.assertEqual(re.findall('<option value="([a-z]+)"',header),ORDER)
        self.assertEqual(set(ORDER),set(LANGUAGE))
        self.assertEqual(list(LANGUAGE.values()),list(range(10)))
        self.assertEqual(len(panorama.WORDS),10)
        catalog=(ROOT/'languages.js').read_text(encoding='utf8')
        self.assertEqual(re.findall(r"\['([a-z]{2})','[^']+','[^']+'\]",catalog.split('const internal=')[0]),ORDER)
        self.assertEqual(re.search(r'const internal=\[(.*?)\]',catalog).group(1).replace("'","").split(','),list(LANGUAGE))
        for key,table in _WORDS.items():
            for row in table if isinstance(table[0],list) else [table]:
                self.assertEqual(len(row),10,key)
                self.assertTrue(all(isinstance(text,str) and text.strip() for text in row),key)

    def test_command_rendering_is_local(self):
        room=dict(connected=True,now=30,host='alpha',members=[
            dict(id='alpha',name='Pilot',teamId='one',online=True,
                 order=dict(code=2,detail='Orion',due=100),
                 report=dict(code=5,detail='Hangar'))])
        original=json.dumps(room)
        for code,i in LANGUAGE.items():
            frame=hud_frame(dict(lang=code,me='alpha',room=room))
            own=frame['panorama']['me']
            self.assertEqual(own['cmd'],_WORDS['commands'][2][i]+' · Orion')
            self.assertEqual(own['report'],_WORDS['reports'][5][i]+' · Hangar')
            self.assertEqual(own['due'],70)
            self.assertEqual(own['name'],'Pilot')
            for frozen in (False,True):
                lost=hud_frame(dict(lang=code,me='alpha',room=dict(room,connected=False,frozen=frozen)))
                self.assertEqual(lost['panorama']['lang'],i)
                panorama.compose(lost,1)
        self.assertEqual(json.dumps(room),original)
