#version 300 es
precision highp float;
uniform vec2 center,axes,light;
uniform vec2 ticketCut;
uniform vec2 vertices[6];
uniform int count;
uniform vec3 tint,alt,dye;
uniform bool daylight;
uniform float zoom,radius,level;
out vec4 fragColor;
float sd(vec2 p){
  if(ticketCut.y>0.){
    // Rounded rectangle minus the two circular bites at the perforation.
    vec2 q=abs(p)-axes+radius;
    float body=length(max(q,0.))+min(max(q.x,q.y),0.)-radius;
    vec2 notch=vec2(abs(p.x-ticketCut.x),abs(p.y)-axes.y);
    // Outside the ticket only the lips, not the missing half of the circle,
    // cast light into the opening.
    if(notch.y>0. && notch.x<ticketCut.y) return length(notch-vec2(ticketCut.y,0.));
    return max(body,ticketCut.y-length(notch));
  }
  if(count==0){
    vec2 v=p/axes;
    return (length(v)-1.)*clamp(length(v)/max(length(v/axes),.00001),min(axes.x,axes.y),max(axes.x,axes.y));
  }
  float d=1e9,side=-1e9;
  for(int i=0;i<6;i++){
    if(i>=count)break;
    vec2 a=vertices[i],v=vertices[(i+1)%count]-a,w=p-a;
    vec2 h=w-v*clamp(dot(w,v)/dot(v,v),0.,1.);
    d=min(d,dot(h,h));
    side=max(side,w.x*v.y-w.y*v.x);
  }
  return (side>0.?sqrt(d):-sqrt(d))-radius;
}
float gauss(float x){return exp(-x*x);}
float sq(float x){return x*x;}
void main(){
  vec2 p=(gl_FragCoord.xy-center)*vec2(1.,-1.)/zoom;
  float d=-sd(p);
  if(d < -22.)discard;
  vec2 n=normalize(vec2(sd(p+vec2(1,0))-sd(p-vec2(1,0)),
                        sd(p+vec2(0,1))-sd(p-vec2(0,1)))+vec2(1.e-6));
  if(ticketCut.y>0.) n*=1.-smoothstep(3.,23.,d);
  vec2 uv=p/axes;
  vec2 source=normalize(vec2(-.61,-.83)+light*.27);
  float facing=dot(n,source);
  float phi=uv.x*3.6+uv.y*1.84+light.x*.84;
  float bend=sin(phi+2.7*n.y)+.52*cos(uv.y*6.-n.x*2.7);
  float spark=pow(abs(facing),12.);
  float arc=sq(.5+.5*cos(phi*1.5-n.x*4.+bend));
  float power=.49+.6*level;
  float key=.19+.51*arc+1.02*spark;
  float rim=max(.85,1.05/zoom);
  float z=max(0.,d);
  vec3 edge=mix(tint,alt,.32+.29*sin(phi*1.8+n.x*2.));
  vec3 white=mix(edge,vec3(1.),.89);
  float coverage=smoothstep(-.92/zoom,.92/zoom,d);
  if(daylight){
    // In daylight the rim absorbs colour and casts a small tinted contact shadow.
    vec3 glass=mix(vec3(1.),dye,.065+.083*level+.025*uv.y);
    glass=mix(glass,edge,(.08+.25*arc)*exp(-z*.058)*power);
    float lip=gauss((d-4.-bend*2.1)/(2.3+3.*arc));
    glass=mix(glass,dye,(.18+.28*arc)*lip*power);
    glass=mix(glass,dye,gauss((d-.85)/rim)*(.52+.42*level));
    float sheen=gauss((d-3.6)/rim)*(.18+.64*spark+.36*arc);
    sheen+=gauss((d-10.-bend*4.)/(2.4+3.*arc))*(.21+.75*max(facing,0.));
    glass=mix(glass,vec3(1.),clamp(sheen,0.,1.));
    float shadow=gauss((d+4.*n.y)/9.)*(.105+.14*max(n.y,0.))*power;
    vec3 shade=mix(vec3(.12,.23,.39),dye,.68);
    fragColor=mix(vec4(shade*shadow,shadow),vec4(glass,1.),coverage);
    return;
  }
  // Light is concentrated at the bevel; the centre stays clear under text.
  vec3 base=vec3(.022,.026,.052)+tint*(.031+.038*level+.025*bend);
  base+=edge*exp(-z*.059)*(.075+.21*key);
  vec3 shine=edge*gauss((d-1.6)/rim)*(.56+.72*key);
  shine+=white*gauss((d-2.1)/(.72*rim))*(.15+1.23*spark+.32*arc);
  shine+=edge*gauss((d-3.)/(3.8+6.*arc))*.61*key;
  shine+=mix(edge,white,.6)*gauss((d-6.-bend*2.4)/(1.65+3.*arc))*.47*key;
  shine+=edge*gauss((d-14.-bend*5.)/(1.9+5.*arc))*.23*key;
  shine+=mix(alt,white,.4)*gauss((d-19.-6.*sin(phi+n.y*3.))/6.5)*.24*spark;
  float halo=gauss(d/11.)*(.09+.18*spark)*power;
  fragColor=vec4(mix(edge*halo,(base+shine*power)*power,coverage),mix(halo,1.,coverage));
}
