import {
  AmbientLight,
  BufferGeometry,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  FogExp2,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export function initCinema(hero: HTMLElement, theater: HTMLDialogElement) {
  // Render the still auditorium only on entry and resize.
  const seats = theater.querySelector('canvas')!
  let drawRoom: ReturnType<typeof createRoom> | undefined
  function resizeRoom() {
    if (!theater.open) return
    drawRoom ??= createRoom(seats)
    drawRoom(theater.clientWidth, theater.clientHeight)
  }
  new ResizeObserver(resizeRoom).observe(theater)
  resizeRoom()
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const canvas = hero.querySelector('canvas')!
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false })
  const scene = new Scene()
  const camera = new PerspectiveCamera(42, 1, 0.1, 40)
  camera.position.z = 10
  const geometry = new BufferGeometry()
  const stars = Array.from({ length: 360 }, () => [
    (Math.random() - 0.5) * 30,
    (Math.random() - 0.5) * 11,
    Math.random() * 9 - 5,
  ])
  geometry.setAttribute('position', new Float32BufferAttribute(stars.flat(), 3))
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock: { value: 0 } },
    vertexShader: `
    uniform float clock;
    varying float glow;
    void main(){
      float seed=position.x*9.2;
      vec3 p=position;
      p.x+=sin(clock*.14+seed)*.46;
      p.y=mod(p.y+clock*.048+6.,12.)-6.;
      vec4 mv=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(30./(-mv.z),1.,6.);
      glow=.26+.22*sin(seed+clock*.57);
    }`,
    fragmentShader: `
    varying float glow;
    void main(){
      float r=length(gl_PointCoord-.5);
      gl_FragColor=vec4(1.,.84,.59,(1.-smoothstep(.02,.50,r))*glow);
    }`,
  })
  scene.add(new Points(geometry, material))
  let visible = false,
    timer = 0
  function tick() {
    if (!visible || document.hidden || theater.open) return
    material.uniforms.clock.value = performance.now() / 1000
    renderer.render(scene, camera)
    timer = window.setTimeout(tick, 50)
  }
  function restart() {
    clearTimeout(timer)
    tick()
  }
  new ResizeObserver(() => {
    if (!hero.clientHeight) return
    camera.aspect = hero.clientWidth / hero.clientHeight
    camera.updateProjectionMatrix()
    renderer.setSize(hero.clientWidth, hero.clientHeight)
  }).observe(hero)
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting
    restart()
  }).observe(hero)
  document.addEventListener('visibilitychange', restart)
  theater.addEventListener('close', restart)
}

function createRoom(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
  const scene = new Scene()
  const camera = new PerspectiveCamera(42, 1, 0.1, 50)
  camera.position.z = 10
  scene.fog = new FogExp2(0x110b0b, 0.039)
  const light = new DirectionalLight(0xffddd4, 4.8)
  light.position.set(0, 3, -6)
  const side = new DirectionalLight(0xfb7360, 1.3)
  side.position.set(-7, 4, 0)
  scene.add(light, side, new AmbientLight(0xffe3e3, 0.38))

  const rows = 4,
    columns = 37
  const pose = new Object3D()
  function upholstery(
    w: number,
    h: number,
    d: number,
    r: number,
    color: string,
    offset: number,
    y: number,
  ) {
    const seats = new InstancedMesh(
      new RoundedBoxGeometry(w, h, d, 4, r),
      new MeshStandardMaterial({ color, roughness: 0.8 }),
      rows * columns,
    )
    for (let row = 0; row < rows; row++) {
      for (let n = 0; n < columns; n++) {
        const x = (n - 18 + (row % 2) * 0.5) * 1.1
        const z = 1.55 - row * 1.96 + x * x * 0.016
        pose.position.set(x, -3.42 - row * 0.11 + y, z + offset)
        pose.rotation.set(0.1, Math.atan(x / 22), 0)
        pose.updateMatrix()
        const index = row * columns + n
        seats.setMatrixAt(index, pose.matrix)
        seats.setColorAt(index, new Color().setScalar(1 - row * 0.12))
      }
    }
    scene.add(seats)
  }
  upholstery(1.025, 1.48, 0.44, 0.215, '#751625', 0, 0)
  upholstery(0.91, 1.34, 0.26, 0.127, '#480b17', 0.111, -0.018)
  upholstery(0.83, 1.28, 0.25, 0.115, '#631322', 0.134, -0.034)
  return (width: number, height: number) => {
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    renderer.setSize(width, height)
    renderer.render(scene, camera)
  }
}
