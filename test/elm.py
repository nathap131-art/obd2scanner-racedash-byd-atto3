# Fake ELM327 over TCP answering like an Atto 3 BMS. argv: port, state file (first line: charge|drive|dead)
import socket,sys,threading,time
soc=[52.0]
def le(v): return '%02X%02X'%(v&255,v>>8&255)
def reply(c,st):
    c=c.replace(' ','').upper()
    if c.startswith('AT'):
        return {'ATZ':'ELM327 v1.5','ATRV':'13.4V','ATDPN':'A6'}.get(c,'OK')
    if c=='0100': return '4100BE3FA813'
    if st=='dead': return 'NO DATA'
    cur=5000-160 if st=='charge' else 5000+1200
    if st=='charge': soc[0]+=0.002
    v={'221FFC':le(int(soc[0]*100)),'220008':le(430),'220009':le(cur),'220032':'48','22002B':le(3312),'22002D':le(3321),'22002F':'44','220031':'4B','22000A':le(882),'22000B':le(143),'220011':le(5210),'220012':le(4980)}.get(c[:6])
    if v: return '62'+c[2:6]+v
    if c.startswith('1902'): return '5902FF'
    if c.startswith('22'):
        d=int(c[2:6],16)
        if 0x16c<=d<=0x1bb:
            o=(d-0x16c)%8; m=(d-0x16c)//8
            return '62'+c[2:6]+({1:le(3310+m),3:le(3320+m),5:'4A',7:'45'}.get(o,'01'))
    return '7F'+c[:2]+'31'
def serve(s):
    b=b''
    while True:
        try: x=s.recv(256)
        except OSError: return
        if not x: return
        b+=x
        while b'\r' in b:
            l,b=b.split(b'\r',1); l=l.decode().strip()
            open(sys.argv[2]+'.log','a').write(l+'\n')
            s.sendall((reply(l,open(sys.argv[2]).readline().strip())+'\r\r>').encode())
k=socket.socket(); k.setsockopt(socket.SOL_SOCKET,socket.SO_REUSEADDR,1); k.bind(('127.0.0.1',int(sys.argv[1]))); k.listen(5)
while True:
    s,_=k.accept(); threading.Thread(target=serve,args=(s,),daemon=True).start()
