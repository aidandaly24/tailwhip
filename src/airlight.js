// Integrate the visible segment of each ray inside the directional shadow
// frustum. Work at quarter resolution and upsample with the full depth.
export const airSource = `
#include <packing>
uniform sampler2D depth, occluders;
uniform mat4 invVP, sunVP;
uniform vec3 eye;
uniform float base;
void main(){
  vec4 endP=invVP*vec4(v*2.-1.,texture2D(depth,v).x*2.-1.,1.);
  vec3 ray=endP.xyz/endP.w-eye;
  float distanceToEnd=length(ray);
  vec3 dir=ray/max(distanceToEnd,.001);
  float len=min(distanceToEnd,28.);
  vec3 start=(sunVP*vec4(eye,1.)).xyz;
  vec3 span=(sunVP*vec4(dir*len,0.)).xyz;
  float light=0.;
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  for(int i=0;i<12;i++){
    float t=(float(i)+jitter)/12.;
    vec3 p=start+t*span;
    float z=unpackRGBAToDepth(texture2D(occluders,p.xy));
    float rim=max(abs(p.x-.5),abs(p.y-.5));
    float h=eye.y+dir.y*t*len-base;
    light+=step(p.z-.0001,z)*(1.-smoothstep(.4,.5,rim))*exp(-.15*max(h,0.));
  }
  gl_FragColor=vec4(light*len/336.,min(distanceToEnd/48.,1.),0.,1.);
}`
