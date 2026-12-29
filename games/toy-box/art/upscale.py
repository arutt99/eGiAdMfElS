"""Enlarges art four times. usage: python upscale.py model_dir out_dir images..."""
import sys,time,ncnn,numpy as np
from PIL import Image
M=sys.argv[1]+'/'
def load(name):
    n=ncnn.Net();n.opt.use_vulkan_compute=False;n.opt.num_threads=4
    n.load_param(M+name+'.param');n.load_model(M+name+'.bin');return n
net=load('realesrgan-x4plus-anime')
def run(a):
    src=np.ascontiguousarray(a.transpose(2,0,1),dtype=np.float32);m=ncnn.Mat(src).clone();ex=net.create_extractor();ex.input('data',m)
    _,o=ex.extract('output');return np.array(o).copy().transpose(1,2,0)
def up(rgb,T=160,P=24):
    H,W=rgb.shape[:2];pad=np.pad(rgb,((P,P),(P,P),(0,0)),'edge');out=np.zeros((H*4,W*4,3),np.float32)
    for y in range(0,H,T):
        for x in range(0,W,T):
            h,w=min(T,H-y),min(T,W-x);t=run(pad[y:y+h+2*P,x:x+w+2*P]);out[y*4:(y+h)*4,x*4:(x+w)*4]=t[P*4:(P+h)*4,P*4:(P+w)*4]
    return out.clip(0,1)
for f in sys.argv[3:]:
    t=time.time();im=Image.open(f).convert('RGBA');a=np.asarray(im).astype(np.float32)/255
    rgb,al=a[...,:3],a[...,3:]
    if al.min()<1: rgb=rgb*al+np.array([.12,.04,.12],np.float32)*(1-al) # outline colour behind the edges
    o=up(rgb)
    if al.min()<1:
        A=up(np.repeat(al,3,2)).mean(2,keepdims=True);A=((A-.15)/.7).clip(0,1);o=np.concatenate([o,A],2)
    n=f.split('/')[-1].rsplit('.',1)[0];Image.fromarray((o*255+.5).astype(np.uint8)).save(f'{sys.argv[2]}/{n}.png');print(n,round(time.time()-t,1),flush=True)
