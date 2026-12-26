"""Makes the models small enough for a phone. Run after exporting: python3 blender/pack.py [cinema or name ...]"""
import os, sys, subprocess, tempfile, struct, json
D = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'assets')
for p in sorted(os.path.join(a, x) for a, _, F in os.walk(D) for x in F if x.endswith('.glb') and (len(sys.argv) < 2 or x[:-4] in sys.argv[1:] or os.path.basename(a) in sys.argv[1:])):
    f = os.path.basename(p); b = open(p, 'rb').read(); j = json.loads(b[20:20 + struct.unpack('<I', b[12:16])[0]])
    if 'EXT_meshopt_compression' in j.get('extensionsUsed', []): continue
    t = os.path.join(tempfile.mkdtemp(), f); open(t, 'wb').write(b)
    subprocess.run(['npx', 'gltf-transform', 'meshopt', t, p, '--level', 'high'], check=True, stdout=subprocess.DEVNULL)        # not 'optimize': it merges materials, and their names matter here
    print(f, len(b) // 1024, '->', os.path.getsize(p) // 1024, 'KB')
