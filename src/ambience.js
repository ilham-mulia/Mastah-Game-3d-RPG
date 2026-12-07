import * as THREE from 'three';
import { sprite } from './vfx/textures.js';
import { COLORS } from './vfx/effects.js';
import { PLACES } from './map.js';

// Small signs of life: lantern light, chimney smoke, campfires, cursed flames, drifting spores.
const NEAR = 48; // only what is this close to the hero gives off particles
const PER_SECOND = { chimney: 2, fire: 34, curse: 18, spores: 3, leaves: 5, embers: 6, fountain: 26 };

// Around the king's tomb the day turns to a purple dusk; smoke reddens the dragons' valley, and the
// windy forest lies in green shade.
const MOODS = [
  { place: PLACES.tomb, reach: 12, haze: 0x65557f, top: 0x241d47, near: 20, far: 190, sun: 1.5, glow: 0.95, cloud: 0.12 },
  { place: PLACES.lair, reach: 26, haze: 0xd98f66, top: 0x7a3f4a, near: 34, far: 190, sun: 2.5, glow: 1.15, cloud: 0.3 },
  { place: PLACES.grove, reach: 26, haze: 0xb2ddc4, top: 0x4f9fc0, near: 30, far: 200, sun: 2.4, glow: 1.35, cloud: 0.6 },
].map((mood) => ({ ...mood, haze: new THREE.Color(mood.haze), top: new THREE.Color(mood.top) }));
// Moods a scene of the story can ask for.
const SCENES = Object.fromEntries(Object.entries({
  night: { haze: 0x26346b, top: 0x070c26, near: 16, far: 150, sun: 0.75, glow: 0.62, cloud: 0.06 },
  dusk: { haze: 0x7a5a78, top: 0x2b2450, near: 20, far: 190, sun: 1.4, glow: 0.85, cloud: 0.12 },
  lama: { haze: 0x3a2a5e, top: 0x0b0722, near: 30, far: 230, sun: 1.15, glow: 0.75, cloud: 0.05 },
  dawn: { haze: 0xf0c6a0, top: 0x6a7fc8, near: 40, far: 260, sun: 2.6, glow: 1.3, cloud: 0.5 },
}).map(([id, mood]) => [id, { ...mood, haze: new THREE.Color(mood.haze), top: new THREE.Color(mood.top) }]));
const STORM = new THREE.Color();

const at = new THREE.Vector3();

export class Ambience {
  constructor(scene, world, { sun, glow, sky }) {
    this.sun = sun;
    this.glow = glow;
    this.clouds = world.cloudMaterial;
    this.fog = scene.fog;
    this.sky = sky.mesh.material.uniforms;
    this.day = { haze: scene.fog.color.clone(), top: this.sky.uTop.value.clone(), near: scene.fog.near, far: scene.fog.far, sun: sun.intensity, glow: glow.intensity, cloud: this.clouds.emissiveIntensity };
    this.mood = MOODS[0];
    this.dusk = this.storm = 0;
    this.fires = world.fires.filter((f) => f.kind !== 'lantern');
    const lamps = world.fires.filter((f) => f.kind === 'lantern').map((f) => f.at);
    const glass = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.1, 0.3, 6), new THREE.MeshBasicMaterial({ color: 0xffdf8a }), lamps.length);
    lamps.forEach((lamp, i) => glass.setMatrixAt(i, new THREE.Matrix4().setPosition(lamp)));
    const halos = new THREE.Points(new THREE.BufferGeometry().setFromPoints(lamps), new THREE.PointsMaterial({
      map: sprite('light_01'), color: 0xffb54a, size: 2.6, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    scene.add(glass, halos);
  }

  // A scene changes the light, at once if nobody is looking.
  play(name, atOnce) {
    this.scene = SCENES[name];
    if (this.scene) this.mood = this.scene;
    if (atOnce) this.dusk = this.scene ? 0.98 : 0.02;
  }

  // `storm`: the sky darkens during the hero's ultimate.
  darken(dt, hero, storm, cursed) {
    const strength = ({ place, reach }) => {
      if (!place || (place === PLACES.tomb && !cursed)) return 0;
      const { x, z, r } = place;
      return THREE.MathUtils.clamp(1 - (Math.hypot(hero.x - x, hero.z - z) - r + 2) / reach, 0, 1);
    };
    // the old city lies in endless night until the dragon falls; shadows darken the town meanwhile
    const lama = !this.scene && hero.z > 1500, haunted = !this.scene && this.haunted && hero.z > 520 && hero.z < 900;
    if (lama) this.mood = this.freed ? SCENES.dawn : SCENES.lama;
    else if (haunted) this.mood = SCENES.dusk;
    else if (this.dusk < 0.03 && !this.scene) this.mood = MOODS.find((mood) => strength(mood) > 0) ?? this.mood;
    const { mood } = this, want = this.scene || lama ? 1 : haunted ? 0.7 : strength(mood);
    if (Math.abs(want - this.dusk) < 0.002 && Math.abs(storm - this.storm) < 0.002) return;
    const t = (this.dusk += (want - this.dusk) * (1 - Math.exp(-dt * 2)));
    const s = (this.storm += (storm - this.storm) * (1 - Math.exp(-dt * 5)));
    const { day } = this, mix = (key) => THREE.MathUtils.lerp(day[key], mood[key], t);
    this.fog.color.lerpColors(day.haze, mood.haze, t).lerp(STORM, s * 0.65);
    this.sky.uHaze.value.copy(this.fog.color);
    this.sky.uTop.value.lerpColors(day.top, mood.top, t).lerp(STORM, s * 0.85);
    this.fog.near = mix('near');
    this.fog.far = mix('far');
    this.sun.intensity = mix('sun') * (1 - s * 0.65);
    this.glow.intensity = mix('glow') * (1 - s * 0.45);
    this.clouds.emissiveIntensity = mix('cloud') * (1 - s * 0.8);
  }

  // `hero` is where the camera looks; `cursed`: the tomb still lies in purple dusk.
  update(dt, hero, { skyTime, kind }, { particles }, cursed) {
    STORM.set(kind.colors.sky);
    this.darken(dt, hero, skyTime > 0 ? 1 : 0, cursed);
    for (const { kind, at: spot, reach, off } of this.fires) {
      if (off || Math.random() > PER_SECOND[kind] * dt || spot.distanceToSquared(hero) > NEAR * NEAR) continue;
      if (kind === 'chimney') {
        particles.emit('smoke_01', { at: spot, radius: 0.2, up: [0.8, 1.2], vel: at.set(0.4, 0, 0.1), life: [3, 4.5], size: [0.8, 3], color: 0xf1ece4, alpha: 0.3, additive: false, spin: [-0.3, 0.3], fadeIn: 0.2, fadeOut: 0.3 });
      } else if (kind === 'fire') {
        particles.emit('light_01', { at: spot, radius: 0.45, up: [1.8, 3.4], life: [0.4, 0.8], size: [1.5, 0.3], color: [0xff7a1c, 0xffa62b, 0xff5312], fadeIn: 0.2 });
        if (Math.random() < 0.15) particles.emit('star_04', { at: spot, radius: 0.4, up: [2.5, 5], life: [0.8, 1.6], size: [0.18, 0], color: 0xffc45a });
      } else if (kind === 'curse') {
        particles.emit('light_01', { at: spot, radius: 0.25, up: [1.2, 2.4], life: [0.4, 0.8], size: [1.15, 0.2], color: [COLORS.curse, 0x8a3dff, 0xd58bff], fadeIn: 0.2 });
      } else if (kind === 'fountain') {
        particles.emit('light_01', { at: spot, radius: 0.5, up: [1.6, 3], speed: [0.9, 2], flatVel: true, gravity: 7, life: [0.9, 1.3], size: [0.28, 0.16], color: [0xbfeaff, 0xffffff, 0x7fd0ff], fadeIn: 0.1 });
      } else if (kind === 'leaves') {
        particles.emit('leaf', { at: spot, radius: 9, vel: at.set(2.6, -1.1, 0.8), speed: [0.2, 0.9], life: [4, 6], size: [0.24, 0.3], color: [0xa8e08a, 0xd9f2a0, 0x7fcf9a], additive: false, spin: [-3, 3], fadeIn: 0.1, fadeOut: 0.8 });
      } else if (kind === 'embers') {
        particles.emit('star_04', { at: spot, radius: reach, flat: true, up: [0.8, 2.4], life: [1.2, 2.4], size: [0.3, 0.05], color: [0xff9a3a, 0xffd27a, 0xff5a1c] });
        if (Math.random() < 0.2) particles.emit('smoke_01', { at: spot, radius: reach * 0.6, flat: true, up: [0.6, 1.2], life: [2, 3.2], size: [1.4, 3.6], color: 0x3a2a28, alpha: 0.3, additive: false, spin: [-0.4, 0.4], fadeIn: 0.2, fadeOut: 0.4 });
      } else {
        particles.emit('light_01', { at: spot, radius: 4, up: [0.1, 0.5], speed: [0.1, 0.4], life: [3, 5], size: [0.16, 0.22], color: [0xaef5ff, 0xfff0a8], fadeIn: 0.3, fadeOut: 0.6 });
      }
    }
    // pollen drifting around the hero
    if (Math.random() < dt * 4) {
      particles.emit('light_01', { at: at.copy(hero).setY(2), radius: 14, speed: [0.1, 0.5], life: [3, 5], size: [0.1, 0.14], color: 0xfff6cf, alpha: 0.8, fadeIn: 0.3, fadeOut: 0.6 });
    }
  }
}
