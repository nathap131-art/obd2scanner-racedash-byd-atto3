import zipfile
i=zipfile.ZipFile('work/lib/app16.jar'); o=zipfile.ZipFile('work/lib/app.jar','w',zipfile.ZIP_STORED)
for n in i.namelist():
    if n.endswith('/'): continue
    b=i.read(n)
    if n.endswith('.class'): b=b[:6]+b'\0\x34'+b[8:]
    o.writestr(n,b)
o.close()
