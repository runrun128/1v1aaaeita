import * as T from 'three'
import leaf from './textures/grass.jpg'
import board from './textures/wood.jpg'
import tile from './textures/stone.jpg'
import soil from './textures/dirt.jpg'

function surface(url) {
  let map = new T.TextureLoader().load(url)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.MirroredRepeatWrapping
  map.anisotropy = 8
  return map
}
const grass = surface(leaf),
  stone = surface(tile),
  dirt = surface(soil),
  plank = surface(board)
export const wood = new T.MeshStandardMaterial({
  map: plank,
  bumpMap: plank,
  bumpScale: 0.14,
  roughness: 0.77,
})
export function blocks(tint, rock) {
  let map = rock ? stone : plank
  return new T.MeshStandardMaterial({
    color: tint,
    map,
    bumpMap: map,
    bumpScale: rock ? 0.19 : 0.11,
    roughness: rock ? 0.88 : 0.68,
  })
}
export function meadow(size, biome) {
  const m = new T.MeshStandardMaterial({ map: grass, roughness: 0.96 })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      biome: { value: biome },
      trail: { value: dirt },
      paving: { value: stone },
      sizeM: { value: size },
    })
    s.fragmentShader =
      'uniform sampler2D trail,paving; uniform float sizeM,biome;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
 vec2 p=(vMapUv-.5)*sizeM*2.;
 vec2 uv=p*.32;
 float wave=sin(p.x*.6+p.y*.42)+cos(p.y*.81)+.42*sin(p.x*2.2)*sin(p.y*1.4);
 vec3 leaf=texture2D(map,uv+.046*wave).rgb;
 vec3 meadow=mix(leaf,texture2D(map,mat2(.6,.8,-.8,.6)*p*.154).rgb,.32);
 meadow*=mix(vec3(.59,1.04,1.35),vec3(1.31,.95,.75),.5+.24*wave);
 vec3 earth=texture2D(trail,p*.21).rgb;
 vec3 slab=texture2D(paving,p*.243).rgb;
 float edge=abs(p.x-1.4*sin(p.y*.21))+.32*wave+.74*leaf.g;
 float path=min(edge,abs(p.y+1.3*sin(p.x*.24))+.38*wave+leaf.g);
 float plaza=length(p)+.24*wave;
 vec3 ground=mix(earth,meadow,smoothstep(1.6,2.4,path));
 ground=mix(ground,slab,1.-smoothstep(6.22,6.44,plaza));
 if(biome > 1.5)ground=mix(slab*vec3(.43,.74,1.),vec3(.59,.79,.97)*(.76+.29*slab.b+.05*wave+.17*leaf.g),smoothstep(1.7,3.,path));
 else if(biome>.5)ground=mix(earth*vec3(.86,.47,.35),vec3(1.,.53,.23)*(.52+.54*earth.r+.08*wave+.06*sin(.83*p.x+.23*p.y+wave)),smoothstep(1.,3.,path));
 diffuseColor.rgb*=ground*(.91+.09*sin(.29*p.x+.41*p.y));
 `,
      )
  }
  return m
}
export function tufts(parent, size, random) {
  let points = [],
    colors = []
  for (let i = 0; i < size * size * 3; i++) {
    let x = (random() - 0.5) * size * 2,
      z = (random() - 0.5) * size * 2
    if (Math.abs(x) < 3 || Math.abs(z) < 3 || Math.hypot(x, z) < 6.4) continue
    let h = 0.09 + random() * 0.18
    for (let j = 0; j < 5; j++) {
      let a = random() * 6.28,
        u = Math.cos(a),
        v = Math.sin(a),
        cx = x + u * 0.095,
        cz = z + v * 0.095
      points.push(
        cx - 0.045 * v,
        0,
        cz + 0.045 * u,
        cx + 0.045 * v,
        0,
        cz - 0.045 * u,
        cx + u * 0.122,
        h * (0.6 + random() * 0.6),
        cz + v * 0.122,
      )
      colors.push(
        0.03,
        0.15,
        0.014,
        0.055,
        0.16,
        0.03,
        0.24 + random() * 0.22,
        0.73,
        0.065,
      )
    }
  }
  let g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  let o = new T.Mesh(
    g,
    new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true }),
  )
  parent.add(o)
}
