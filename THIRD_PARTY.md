# WARLORD International · Third-party notices

Keep these notices with redistributed copies. Each component retains its own terms. They do not grant rights to the rest of WARLORD.

## Game interface

WARLORD is an independent, unofficial, free companion for Star Citizen. Roberts Space Industries and Cloud Imperium Games do not endorse or support it. The generated telemetry bindings in `sc/game/telemetry/v1/` are distributed under the [Star Citizen Developer Terms and Licence](RSI-LICENSE.txt). The local telemetry reader, fleet interface, network protocol and overlay are WARLORD integrations. The RSI terms do not grant general permission to redistribute game artwork.

## Interface

| Component | Use | Notices |
|---|---|---|
| Inter 4.001 | Embedded typeface | [SIL Open Font License 1.1](notices/inter.txt) |
| DM Mono 1.000 | Embedded typeface | [SIL Open Font License 1.1](notices/dm-mono.txt) |
| milsymbol 3.0.6 | Tactical symbols | [MIT license](notices/milsymbol.txt) |

The font and symbol notices are also in `fleet.html`. The Inter font metadata and the accompanying license file carry different copyright years. Both are preserved. Other system fonts are supplied by the device.

## Windows runtime

The Windows archive includes [CPython 3.12.10 and its component notices](notices/cpython-windows.txt). The original license is also at `app/runtime/LICENSE.txt` in the ZIP.

By using or redistributing the Windows build, you agree to the section **Additional Conditions for this Windows binary build** in that file. Keep all Microsoft copyright, trademark and patent notices intact. Do not imply Microsoft endorsement, distribute Microsoft Distributable Code to run on other platforms, or include it in malicious, deceptive or unlawful programs. Pass these conditions on to downstream distributors and users. They apply to the Microsoft Distributable Code in the Windows build.

## Telemetry dependencies

| Package | Windows archive | Linux archive | License text |
|---|---|---|---|
| grpcio | 1.71.0 | 1.78.2 | [Apache 2.0 and bundled notices](notices/grpcio.txt) |
| protobuf | 5.29.6 | 5.29.6 | [BSD 3-Clause](notices/protobuf.txt) |
| typing_extensions | — | 4.16.0 | [PSF license and notices](notices/typing-extensions.txt) |

The Linux archive contains Python wheels. It uses the system interpreter. The Windows archive keeps package licenses inside each package’s `.dist-info` directory. The source checkout lists optional Python dependencies in [requirements.txt](requirements.txt).

The gRPC notice includes BSD and Mozilla Public License 2.0 terms. Source packages are available from the upstream publisher for [grpcio 1.71.0](https://pypi.org/project/grpcio/1.71.0/#files) and [grpcio 1.78.2](https://pypi.org/project/grpcio/1.78.2/#files). Choose the source distribution matching the version in your archive.
