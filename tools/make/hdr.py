import numpy as np,sys
def read(f):
    b=open(f,'rb').read();i=b.index(b'\n\n')+2;j=b.index(b'\n',i);h,w=int(b[i:j].split()[1]),int(b[i:j].split()[3]);d=np.frombuffer(b,np.uint8,offset=j+1);o=np.zeros((h,w,4),np.uint8);p=0;raw=d.tobytes()
    for y in range(h):
        p+=4
        for c in range(4):
            x=0;row=o[y,:,c]
            while x<w:
                n=raw[p];p+=1
                if n>128: row[x:x+n-128]=raw[p];p+=1;x+=n-128
                else: row[x:x+n]=d[p:p+n];p+=n;x+=n
    return o[...,:3].astype(np.float32)*np.exp2(o[...,3:].astype(np.float32)-136)
