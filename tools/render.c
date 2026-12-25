// Small CPU rasterizer for browsers without WebGL2. RGBA8 surface, reciprocal depth buffer.
typedef unsigned int U;
typedef struct{float x,y,z,u,v,r,g,b;} V;
static U *pixels,*tex;static float *depth;static int W,H,TW,TH;static float offset,focal,fr,fg,fb,farZ;
#define MAX(a,b) ((a)>(b)?(a):(b))
#define MIN(a,b) ((a)<(b)?(a):(b))
static float *lit;
static int road;
void setup(float* light){lit=light;}
void begin(U*p,float*d,int w,int h,float f,float red,float green,float blue,float far,float shift){
offset=shift;pixels=p;depth=d;W=w;H=h;focal=f;fr=red;fg=green;fb=blue;farZ=far;
for(int k=0;k<w*h;k++)depth[k]=0;
}
static V lerp(V a,V b){float t=(.14f-a.z)/(b.z-a.z);
#define L(s) a.s+(b.s-a.s)*t
return(V){L(x),L(y),.14f,L(u),L(v),L(r),L(g),L(b)};
}
static inline V screen(V a){
a.z=1/a.z;a.x=a.x*focal*a.z+W*.5f+offset;a.y=H*.5f-a.y*focal*a.z;
a.u*=a.z;a.v*=a.z;return a;}
static void tri(V a,V b,V c){
a=screen(a);b=screen(b);c=screen(c);
int left=MAX(0,(int)MIN(a.x,MIN(b.x,c.x))),right=MIN(W-1,(int)MAX(a.x,MAX(b.x,c.x)));
int top=MAX(0,(int)MIN(a.y,MIN(b.y,c.y))),bot=MIN(H-1,(int)MAX(a.y,MAX(b.y,c.y)));
if(right<left||bot<top)return;
float det=(b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y);
if(__builtin_fabsf(det)<.09f)return;
float inv=1/det,sy=(a.x-c.x)*inv,sx=(c.y-a.y)*inv,ty=(b.x-a.x)*inv,tx=(a.y-b.y)*inv;
// Clip the span to the two active edges. Avoid scanning large empty rectangles.
V l=a,m=b,h=c,swap;
if(l.y>m.y){swap=l;l=m;m=swap;}
if(m.y>h.y){swap=m;m=h;h=swap;}
if(l.y>m.y){swap=l;l=m;m=swap;}
float la=(h.x-l.x)/(h.y-l.y);
float lb=(m.x-l.x)/MAX(.0000001f,m.y-l.y),mb=(h.x-m.x)/MAX(.0000001f,h.y-m.y);
int bound=left,last=right;
for(int y=top;y<=bot;y++){
float ty0=y+.5f;
float e0=l.x+la*(ty0-l.y),e1=ty0<m.y?l.x+lb*(ty0-l.y):m.x+mb*(ty0-m.y);
left=MAX(bound,(int)MIN(e0,e1)-1);right=MIN(last,(int)MAX(e0,e1)+1);
float s=(y+.5f-a.y)*sy+(left+.5f-a.x)*sx,t=(y+.5f-a.y)*ty+(left+.5f-a.x)*tx;
for(int x=left;x<=right;x++,s+=sx,t+=tx){
float w=1-s-t;
if(s<-.00001f||t<-.00001f||w<-.00001f)continue;
float q=w*a.z+s*b.z+t*c.z;int k=y*W+x;
if(q<=depth[k])continue;
float r=w*a.r+s*b.r+t*c.r,g=w*a.g+s*b.g+t*c.g,bv=w*a.b+s*b.b+t*c.b;
if(TW){
float u=(w*a.u+s*b.u+t*c.u)/q,v=(w*a.v+s*b.v+t*c.v)/q;
int i=(int)((u-__builtin_floorf(u))*TW),j=(int)((1-(v-__builtin_floorf(v)))*TH);
U px=tex[MIN(j,TH-1)*TW+MIN(i,TW-1)];if((px>>24)<100)continue;
r*=(px&255)/255.f;g*=((px>>8)&255)/255.f;bv*=((px>>16)&255)/255.f;
}
if(road&&lit&&lit[0]>.0f){
float vx=((x-W*.5f-offset)/focal)/q,vy=((H*.5f-y)/focal)/q;
float dx=lit[1]+vx*lit[3]+vy*lit[5]-lit[7]/q;
float dz=lit[2]+vx*lit[4]+vy*lit[6]-lit[8]/q;
float f=dx*lit[9]+dz*lit[10],s=dx*lit[10]-dz*lit[9];
float wide=1.f+MAX(f,0.f)*.31f;
float beam=lit[11]*MAX(0.f,1.f-s*s/(wide*wide))*MAX(0.f,1.f-f/22.f)*MIN(1.f,MAX(0.f,(f-1.f)*.6f));
float pool=lit[12]*MAX(0.f,1.f-(s*s*.55f+(f+3.1f)*(f+3.1f)*.51f));
float wet=lit[13]*MAX(0.f,1.f-__builtin_fabsf(s)*.16f)*20;
r+=beam+pool+wet;g+=beam*.94f+wet;bv+=beam*.78f+wet*1.5f;
}
float fog=MIN(1.f,MAX(0.f,(1/q/farZ-.17f)*1.205f));fog=fog*fog*(3-2*fog);
#define C(x,f) (U)MIN(255.f,((x)+((f)-(x))*fog))
pixels[k]=0xff000000|(C(bv,fb)<<16)|(C(g,fg)<<8)|C(r,fr);depth[k]=q;
}}}
void draw(float *in,U *idx,int n,int count,float*m,V *v,U *tx,int tw,int th){
tex=tx;TW=tw;TH=th;road=(int)m[25];
for(int i=0;i<n;i++,in+=11){
float x=in[0],y=in[1],z=in[2];
#define Q(k) m[k]*x+m[k+4]*y+m[k+8]*z+m[k+12]
float l=MAX(0.f,in[3]*m[16]+in[4]*m[17]+in[5]*m[18]);
v[i]=(V){Q(0),Q(1),-(Q(2)),in[6],in[7],in[8]*(m[19]+l*m[22]),in[9]*(m[20]+l*m[23]),in[10]*(m[21]+l*m[24])};
}
for(int i=0;i+2<count;i+=3){
V a=v[idx[i]],b=v[idx[i+1]],c=v[idx[i+2]];
if((a.z>farZ&&b.z>farZ&&c.z>farZ)||(a.z<.14f&&b.z<.14f&&c.z<.14f))continue;
if(a.z>=.14f&&b.z>=.14f&&c.z>=.14f){tri(a,b,c);continue;}
V pts[4],s[4]={a,b,c,a};int j=0;
for(int k=0;k<3;k++){int ok=s[k].z>=.14f;if(ok)pts[j++]=s[k];if(ok!=(s[k+1].z>=.14f))pts[j++]=lerp(s[k],s[k+1]);}
if(j>=3)tri(pts[0],pts[1],pts[2]);if(j==4)tri(pts[0],pts[2],pts[3]);
}}
