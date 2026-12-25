"""One source, three outputs:
   out/joint/      the app and its launcher (GitHub Pages)
   dashboard.html  the same screens served by Apps Script, kept as the spare page
   index.html      preview (made by preview.py from dashboard.html)"""
import re,os,shutil,hashlib
r=lambda f:open(f,encoding='utf-8').read()
HOST='https://cnbglobalgroup.github.io/system-port/joint/'
# ---- spare page
o=r('head.html'); head=o[:o.index('<style>')]
d3cdn=re.search(r'<script src="[^"]*d3[^"]*"></script>',o).group(0)
start='<script>window.CNB.set(window.DATA || {}); window.CNBGLASS(); window.CNBFX();</script>\n'
open('dashboard.html','w',encoding='utf-8').write(head+'<style>\n'+r('style.css')+'\n'+r('fx.css')+'</style>\n</head>\n<body>\n'+r('body.html')+'\n<script>window.DATA = <?!= data ?>;</script>\n'+d3cdn+'\n<script>\n'+r('app.js')+'</script>\n'+r('glass.js')+r('fx.js')+start+'</body>\n</html>\n')
# ---- app
old=r('launcher.html')
setup_css=old[old.index('<style>')+7:old.index('/* App mode:')]+'@media (prefers-reduced-motion: reduce) { .splash .spinner { animation: none; } }\n'
missing=old[old.index('  <!-- Link without its access key -->'):old.index('</main>')]
setup=old[old.index('  <!-- Opened from the shared link'):old.index('  <!-- Link without its access key -->')]
icon=re.search(r'  <img class="icon".*\n',old).group(0)
meta=old[old.index('<meta charset'):old.index('<link rel="preconnect"')]
ff=''
for w in(400,500,600):
    for fam,fn,rg in(('Anuphan','anuphan-thai','U+0E01-0E3E,U+0E40-0E5B,U+200C-200D,U+25CC'),('Anuphan','anuphan-latin','U+0000-00FF,U+2000-206F,U+2212,U+2248'),('Inter','inter-latin','U+0000-00FF,U+2000-206F,U+2212,U+2248'),('Inter','inter-baht','U+0E3F,U+20A0-20C0')):
        ff+=f"@font-face{{font-family:{fam};font-weight:{w};font-display:swap;src:url(f/{fn}-{w}.woff2) format('woff2');unicode-range:{rg}}}\n"
csp="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' https://script.google.com https://script.googleusercontent.com; worker-src 'self'; base-uri 'none'; form-action 'none'"
js=lambda f:re.sub(r'</?script>\n?','',r(f))
page=f'''<!doctype html>
<html lang="th">
<head>
{meta}<meta http-equiv="Content-Security-Policy" content="{csp}">
<style id="css-setup" media="not all">{setup_css}</style>
<style id="css-app">
{ff}{r('style.css').replace(HOST,'')}
{r('fx.css')}
{r('shell.css')}</style>
<script>
/* which page is this, and in which colours? decided before anything is drawn */
(function () {{
  var d = document, r = d.documentElement, app = /^#go=AKfyc[\\w-]{{20,}}$/.test(location.hash), k = 'dark';
  try {{ k = localStorage.getItem('cnb-skin') || k; }} catch (e) {{}}
  r.setAttribute('data-skin', /^(dark|light|modern)$/.test(k) ? k : 'dark');
  r.className = app ? 'native embedded waiting' : 'setup';
  if (app) return;
  d.getElementById('css-setup').media = 'all'; d.getElementById('css-app').media = 'not all';
  var l = d.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@500;600&family=Sarabun:wght@400;500;600;700&display=swap'; d.head.appendChild(l);
}})();
</script>
<style>[hidden] {{ display: none !important; }} html.native .wrap, html.setup .only-app {{ display: none !important; }}</style>
</head>
<body>
<main class="wrap">
{icon}
{setup}{missing}</main>

<div class="only-app">
<div id="splash"><div class="m"><img src="cnb-mark.webp" alt="" width="120" height="94"><i></i></div><span class="bar"></span>
  <div id="fail" hidden><p>ดึงข้อมูลไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่</p><button type="button" id="again">ลองใหม่</button><a id="spare" href="#">เปิดหน้าสำรอง</a></div></div>
<div class="strip" aria-hidden="true"></div>
{r('body.html').replace(HOST,'')}</div>

<script>
{r('d3.cnb.js')}
{r('app.js')}
{js('glass.js')}
{js('fx.js')}
{r('shell.js')}</script>
</body>
</html>
'''
out='out/joint'; shutil.rmtree('out',ignore_errors=True); os.makedirs(out+'/f')
open(out+'/index.html','w',encoding='utf-8').write(page)
for f in os.listdir('f'): shutil.copy('f/'+f,out+'/f/'+f)
for n in('day','night','modern'): shutil.copy(f'silk-{n}.webp',out)
ver=hashlib.sha256((page+r('sw.js')).encode()).hexdigest()[:10]
open(out+'/sw.js','w',encoding='utf-8').write(r('sw.js').replace('__VER__',ver))
print('page',len(page),'spare',len(r('dashboard.html')),'ver',ver)
