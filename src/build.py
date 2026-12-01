import glob
langs=''.join(open(f).read()+'\n' for f in sorted(glob.glob('lang/*.js')))
t=open('index.tpl.html').read()
t=t.replace('/*STYLE*/',open('style.css').read()).replace('/*SIM*/',open('sim.js').read()).replace('/*APP*/',open('i18n.js').read()+'\n'+langs+open('app.js').read())
open('particle-house.html','w').write(t)
print(len(t))
