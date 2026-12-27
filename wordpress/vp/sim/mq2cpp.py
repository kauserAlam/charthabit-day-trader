import re,sys
s=open(sys.argv[1]).read()
s='\n'.join(l for l in s.split('\n') if not l.startswith('#property') and not l.startswith('input group'))
# strings (not inside comments)
out=[]
for l in s.split('\n'):
    m=re.match(r'^((?:[^"/]|"(?:[^"\\]|\\.)*"|/(?!/))*)(//.*)?$',l); code,com=(m.group(1),m.group(2) or '') if m else (l,'')
    code=re.sub(r'"((?:[^"\\]|\\.)*)"',r'S("\1")',code); out.append(code+com)
s='\n'.join(out)
s=re.sub(r"C'(\d+),(\d+),(\d+)'",r'RGBC(\1,\2,\3)',s)
s=re.sub(r'^input ','',s,flags=re.M)
T=r'(double|int|uint|datetime|long|MqlRates|VpProfile|string)'
s=re.sub(r'const '+T+r'\s*&(\w+)\[\]',r'const Arr<\1> &\2',s)
s=re.sub(T+r'\s*&(\w+)\[\]',r'Arr<\1> &\2',s)
def dec(m): return m.group(1)+'Arr<'+m.group(2)+'> '+m.group(3).replace('[]','')+';'
s=re.sub(r'^(\s*)'+T+r'\s+((?:\w+\[\](?:,\s*)?)+);',dec,s,flags=re.M)
# prototypes
protos=[]
for m in re.finditer(r'^((?:int|void|bool|double|string|datetime|uint)\s+\w+\([^{;]*?\))\s*\{',s,flags=re.M): protos.append(re.sub(r'\s+',' ',m.group(1))+';')
i=s.index('int OnInit()')
s=s[:i]+'\n'.join(protos)+'\n'+s[i:]
left=re.findall(r'\w+\[\]',re.sub(r'//.*','',s)); assert not left,left
open(sys.argv[2],'w').write('#include "shim.h"\n'+s)
