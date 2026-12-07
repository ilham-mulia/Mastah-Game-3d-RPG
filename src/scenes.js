import * as THREE from 'three';
import { PLACES, ROAD_LOCK, WILD_END, NEST, LAMA_EXIT, LAMA } from './map.js';
import { PETS } from './pets/kinds.js';
import { CAGE } from './world/magic.js';
import { craftedMaterial } from './world/props.js';
import { COLORS } from './vfx/effects.js';
import { sprite } from './vfx/textures.js';
import { burst } from './vfx/elements.js';

// The animated scenes of the story. Each is made afresh when it plays and returns { shots, finish,
// back, mood }, see cutscene.js. Whatever a scene moves about is put back by finish() or, for the
// princess, the cage, the curse and the gate, by the story itself (settle() in main.js).
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PINK = 0xff8fd0, GOLD = 0xffd36b;
const { tomb, ruins, city, plaza, altar, east, west, north } = PLACES;
const PURPLE = 0xa04dff;
const [NX, NZ, , NTOP] = NEST;
const random = (far) => (Math.random() - 0.5) * 2 * far;

export function scenes({ game, cutscene, princess, boss, dragon, light }) {
  const { world, fx, player, enemies, hero } = game;
  const { magic, npcs } = world;
  const npc = (name) => npcs.find((n) => n.name === name);
  const name = () => hero.name;
  const glitter = (at, color, count = 14, radius = 1) => fx.particles.emit('star_04', { at, radius, up: [0.8, 3], speed: [0.4, 1.6], life: [0.8, 1.5], size: [0.5, 0], color, count });
  const face = (root, to) => (root.rotation.y = Math.atan2(to.x - root.position.x, to.z - root.position.z));
  // Moves something from where it is to a spot.
  const go = (root, to, seconds) => {
    const from = root.position.clone();
    face(root, to);
    cutscene.animate(seconds, (t) => root.position.lerpVectors(from, to, t));
  };
  const place = (person, at, to) => {
    person.root.position.copy(at);
    person.root.visible = true;
    if (to) face(person.root, to);
  };
  const standHero = (x, z, to) => {
    player.position.set(x, 0, z);
    player.facing = player.facingTarget = Math.atan2(to.x - x, to.z - z);
  };
  const firework = (at, color) => {
    fx.particles.emit('light_01', { at, size: [13, 2], life: 0.6, color });
    fx.particles.emit('star_04', { at, speed: [8, 12], gravity: 3.5, drag: 1.5, life: [1.2, 2.1], size: [1.5, 0.2], color: [color, color, 0xffffff], count: 70 });
    fx.flash(V(at.x, 4, at.z), color, 22, 4);
  };
  const curseBolt = (at, width = 0.8) => {
    fx.bolt(V(at.x + random(4), 32, at.z + random(4)), at, { width, life: 0.35, branches: 3, jag: 0.12, depth: 6, color: COLORS.curse });
    fx.impactSparks(at, 1.2, [COLORS.curse, 0xffffff]);
    fx.flash(at, COLORS.curse, 70, 6);
    fx.shake(0.4);
  };

  return {
    // The night the princess was taken, as Kakek Tobi saw it.
    penculikan() {
      const z = 76, [a, b, c] = boss.minions, guard = npc('Pengembara'), home = guard.root.position.clone();
      const wagon = new THREE.Mesh(world.carriage, craftedMaterial);
      wagon.castShadow = true;
      wagon.position.set(0, 0, z + 24);
      wagon.rotation.y = Math.PI;
      const rise = (who, x, pz, turn) => {
        who.root.position.set(x, 0, pz);
        who.root.rotation.y = turn;
        who.root.visible = true;
        who.anim.play('spawn', 0);
        fx.enemySpawn(who.root.position, who === boss ? 2.6 : 1.4);
      };
      return {
        mood: 'night', back: 'black',
        shots: [
          { veil: 'black', time: 5, from: V(-3.6, 1.5, 64), to: V(-2.8, 1.9, 66.5), look: V(0, 1.8, z + 6), lookTo: V(0, 1.5, z - 2), say: ['Kakek Tobi', 'Tadi malam, kereta Putri Kirana melintas di jalan selatan…'], start() {
            magic.curse.visible = false;
            world.scene.add(wagon);
            guard.act('run');
            place(guard, V(2.6, 0, z + 20), V(2.6, 0, 0));
            go(guard.root, V(2.6, 0, z - 3), 4.6);
            cutscene.animate(4.6, (t) => wagon.position.set(0, Math.abs(Math.sin(t * 40)) * 0.05, z + 24 - t * 24));
          }, events: [[4.5, () => guard.act('idle')]] },
          { time: 3.4, from: V(-5.5, 1.1, z - 7), to: V(-4.6, 1.4, z - 8), look: V(0.5, 0.8, z - 1), say: ['Kakek Tobi', 'Lalu tanahnya terbelah.'], start() {
            rise(a, -2.4, z - 2.4, 0.6);
            fx.shake(0.5);
          }, events: [[0.3, () => rise(b, 5.2, z - 3, -0.9)], [0.6, () => rise(c, -4, z + 2, 1.2)], [2.1, () => { guard.act('fall'); fx.impactSparks(V(2.6, 1.2, z - 3), 1.4); }]] },
          { time: 4, from: V(-3.4, 0.9, z - 8), to: V(-2.2, 1, z - 6.6), look: V(2, 1.4, z + 2), lookTo: V(2.6, 3.3, z + 3), fov: 52, start() {
            rise(boss, 3.6, z + 3.4, Math.PI + 0.35);
            curseBolt(V(-3, 0, z + 5), 1);
          }, events: [[0.7, () => curseBolt(V(6, 0, z + 5), 1)], [2, () => boss.roar(fx)], [2.4, () => cutscene.animate(0.7, (t) => {
            wagon.rotation.z = t * t * 1.1;
            wagon.position.x = -t * 1.4;
          })]] },
          { time: 4.2, from: V(-2.6, 1.7, z - 9.5), to: V(-1.6, 1.6, z - 8.2), look: V(1.4, 1.6, z - 4.4), say: ['Putri Kirana', 'Lepaskan aku! Siapa pun, tolong!'], start() {
            place(princess.npc, V(1.4, 0, z - 4.4), V(-1, 0, z - 9));
            princess.npc.act('wave');
            magic.cage.position.set(1.4, 0, z - 4.4);
            magic.cage.visible = true;
            magic.cage.scale.setScalar(0.01);
            cutscene.animate(0.9, (t) => magic.cage.scale.set(1, Math.max(0.01, t * t), 1));
            fx.ground(sprite('magic_01'), V(1.4, 0, z - 4.4), { size: [0.5, 6], life: 4, spin: 1.2, color: COLORS.curse });
            fx.flash(V(1.4, 2, z - 5), 0xc58bff, 30, 1.2);
          }, events: [[0.8, () => fx.shake(0.4)]] },
          { time: 5, from: V(-6, 5.5, z - 11), to: V(-7, 7.5, z - 13), look: V(0.5, 1.5, z), say: ['Kakek Tobi', 'Raja Tengkorak membawanya ke utara, ke makamnya. Cuma kamu yang bisa menolongnya, ' + name() + '.'], start: () => boss.anim.play('idle', 0.3),
            events: [[1.6, () => {
              for (const { root } of [princess.npc, boss, a, b, c]) {
                fx.pillar(root.position, { radius: root === boss.root ? 2.6 : 1.3, height: 26, life: 1.5, color: COLORS.curse });
                glitter(root.position.clone().setY(1.4), COLORS.curse, 20);
              }
              fx.flash(V(0, 2, z), COLORS.curse, 70, 3);
              fx.shake(0.6);
            }], [1.9, () => {
              princess.position.copy(CAGE);
              magic.cage.visible = false;
              for (const who of [boss, a, b, c]) who.vanish();
            }]] },
        ],
        finish() {
          wagon.removeFromParent();
          magic.cage.position.copy(CAGE);
          magic.cage.scale.setScalar(1);
          princess.position.copy(CAGE);
          for (const who of [boss, a, b, c]) who.vanish();
          guard.relax();
          guard.root.position.copy(home);
        },
      };
    },

    // The old tower burns again, and far away somebody sees it.
    menara() {
      const { x, z } = ruins, fire = V(x + 4.3, 10, z + 0.6);
      return {
        back: 'black', mood: 'night',
        shots: [
          { veil: 'black', time: 4.6, path: new THREE.CatmullRomCurve3([V(x - 9, 2.5, z + 12), V(x - 7, 8, z + 4), V(x - 3, 13, z - 8)]), look: V(x + 6, 8, z + 2), lookTo: V(x + 5, 10, z + 2), fov: 52, say: ['Komandan Kaila', 'Nyalakan apinya! Biar sang putri tahu kita datang!'],
            events: [[1.2, () => {
              fx.impactSparks(fire, 2.4, [0xff9a3a, 0xffe08a]);
              fx.pillar(V(x + 7, 12, z + 2.5), { radius: 1.6, height: 30, life: 3.6, color: 0xffb54a });
              fx.flash(fire, 0xffa640, 90, 0.5);
              fx.repeat(3.6, 0.05, () => fx.particles.emit('light_01', { at: fire, radius: 0.7, up: [1.8, 3.6], life: [0.5, 0.9], size: [2.2, 0.4], color: [0xff7a1c, 0xffc23b, 0xff5312], fadeIn: 0.2 }));
            }]] },
          { veil: 'black', time: 4.8, from: V(CAGE.x - 4.5, 3, CAGE.z + 6), to: V(CAGE.x - 1.6, 1.9, CAGE.z + 3.6), look: V(CAGE.x, 1.7, CAGE.z), say: ['Putri Kirana', 'Cahaya itu… Menara Tua menyala. Ada yang mencariku!'], start() {
            face(princess.npc.root, V(CAGE.x - 1, 0, CAGE.z + 5));
            fx.flash(V(CAGE.x - 1, 1.6, CAGE.z + 2.4), 0xffb86b, 26, 0.35);
          }, events: [[2, () => princess.npc.act('cheer')]] },
          { time: 3.6, from: V(tomb.x + 5, 1, tomb.z - 1), to: V(tomb.x + 3.4, 1.4, tomb.z - 2.4), look: V(tomb.x, 2.4, tomb.z - 7), say: ['Putri Kirana', 'Tapi pedang itu masih bergetar. Ia sebentar lagi bangun…'], start: () => fx.ground(sprite('magic_01'), V(tomb.x, 0, tomb.z - 7), { size: [2, 13], life: 4, spin: 0.8, color: COLORS.curse }),
            events: [[0.8, () => curseBolt(V(tomb.x, 2.4, tomb.z - 7), 0.5)], [2.2, () => curseBolt(V(tomb.x, 2.4, tomb.z - 7), 0.9)]] },
        ],
      };
    },

    // Light is hammered into the weapon.
    tempa() {
      const at = player.position.clone(), smith = npc('Pandai Besi'), { x, z } = smith.root.position;
      const side = V(z - at.z, 0, at.x - x).normalize(), middle = V((at.x + x) / 2, 1.5, (at.z + z) / 2);
      const cam = (far, y, along = 0) => middle.clone().addScaledVector(side, far).add(V((at.x - x) * along, y - 1.5, (at.z - z) * along));
      const strike = (big) => () => {
        const spark = V((at.x + x) / 2, 1.4, (at.z + z) / 2);
        fx.impactSparks(spark, big ? 2.2 : 1.3, [0xffb03a, 0xfff0b0]);
        fx.flash(spark, 0xffa640, big ? 80 : 45, 7);
        fx.shake(big ? 0.6 : 0.25);
      };
      return {
        mood: 'dusk',
        shots: [
          { time: 4.2, from: cam(4.6, 2, -0.3), to: cam(3.6, 1.8, 0.1), look: middle, say: ['Pandai Besi', 'Cahaya bintang, masuklah ke senjata ini! Ting! Ting! TING!'], events: [[1.3, strike()], [2.1, strike()], [3.1, strike(true)]] },
          { time: 4.4, from: at.clone().add(V(0, 1, 0)).addScaledVector(side, 2.6), to: at.clone().add(V(0, 2.6, 0)).addScaledVector(side, 5.4), look: at.clone().setY(1.5), lookTo: at.clone().setY(2.6), card: ['Senjata Cahaya', 'segel kutukan bisa dipecahkan'], start() {
            player.cheer();
            fx.levelUp(at);
            fx.aura(player, 4, hero.look.aura);
            fx.pillar(at, { radius: 1, height: 40, life: 2.4, color: 0xffc860 });
          }, events: [[0.7, () => hero.kind.arrive(fx, player.chest)]] },
        ],
      };
    },

    // The sword leaves its stone and the king climbs out of his grave.
    raja() {
      const { x, z } = boss.home, spot = (dx, y, dz) => V(x + dx, y, z + dz), { altar } = world, captive = magic.cage.visible;
      return {
        back: 'white',
        shots: [
          { time: 2.4, from: V(altar.x + 5.4, 1.3, altar.z + 6), to: V(altar.x + 3.2, 1.8, altar.z + 4), look: V(altar.x, 2.4, altar.z), start: () => curseBolt(V(altar.x, 2.6, altar.z), 0.6), events: [[1.1, () => curseBolt(V(altar.x, 2.6, altar.z), 1)], [1.5, () => {
            world.swordTaken = true;
            fx.flash(altar, 0xb56bff, 80, 3);
            fx.ground(sprite('circle_03'), altar, { size: [1, 30], life: 1, growTime: 1, hold: 0.2, color: COLORS.curse });
            fx.shake(0.8);
          }]] },
          ...(captive ? [{ time: 3, from: V(CAGE.x + 2.6, 1.7, CAGE.z + 4.2), to: V(CAGE.x + 1.8, 1.8, CAGE.z + 3.2), look: V(CAGE.x, 1.8, CAGE.z), say: ['Putri Kirana', `${name()}, hati-hati! Dia bangun!`], start() {
            face(princess.npc.root, V(CAGE.x + 1, 0, CAGE.z + 4));
            princess.npc.act('wave');
          } }] : []),
          { time: 3.4, from: spot(-7, 3.6, -7), to: spot(-4.6, 1.6, -6.4), look: spot(0, 0.5, 0), lookTo: spot(0, 2.9, 0), start: () => boss.awaken(fx) },
          { time: 1.5, from: spot(3.4, 0.7, -5.4), to: spot(3, 0.6, -4.8), look: spot(0, 2.6, 0), fov: 58, start: () => fx.flash(spot(2, 2, -4), 0xe4d0ff, 50, 0.6) },
          { time: 3.2, from: spot(-2.6, 0.9, -7.2), to: spot(-1.2, 1.3, -5.6), look: spot(0, 3.5, 0), card: [boss.name, boss.type.title], start() {
            boss.roar(fx);
            fx.flash(spot(-2.5, 2.2, -5), 0xe4d0ff, 70, 0.35); // lights up his face
          }, events: [[0.5, () => curseBolt(spot(5, 0, 3), 1)], [0.9, () => curseBolt(spot(-5, 0, 4), 1)]] },
        ],
        finish() {
          world.swordTaken = false;
          if (boss.state === 'dormant') boss.awaken(fx);
          fx.flash(boss.home, COLORS.curse, 71, 8);
          boss.startFight();
          player.facing = player.facingTarget = Math.atan2(x - player.position.x, z - player.position.z);
        },
      };
    },

    // The king falls, the cage bursts and the princess is free.
    bebas() {
      const b = boss.position.clone(), stand = V(CAGE.x - 5.6, 0, CAGE.z + 4.2), meet = V(CAGE.x - 3.7, 0, CAGE.z + 3);
      return {
        mood: 'dusk',
        shots: [
          { time: 4, path: new THREE.CatmullRomCurve3([V(b.x + 5, 1, b.z + 4), V(b.x + 6.4, 2.4, b.z - 1), V(b.x + 4, 4.4, b.z - 6)]), look: b.clone().setY(1.6), lookTo: b.clone().setY(0.8), fov: 50, start() {
            fx.repeat(3.4, 0.22, () => fx.deathSoul(b.clone().add(V(random(2.4), Math.random() * 1.6, random(2.4)))));
            fx.repeat(3.4, 0.06, () => fx.particles.emit('star_04', { at: b, radius: 3, flat: true, up: [2, 6], life: [0.9, 1.8], size: [0.5, 0], color: [COLORS.curse, 0xffffff] }));
          } },
          { veil: 'white', time: 4.4, from: V(CAGE.x + 4, 1.4, CAGE.z + 6), to: V(CAGE.x + 2.2, 1.8, CAGE.z + 4), look: V(CAGE.x, 1.9, CAGE.z), start() {
            boss.vanish();
            standHero(stand.x, stand.z, CAGE);
            face(princess.npc.root, stand);
            magic.cage.visible = true;
            cutscene.animate(2, (t) => (magic.cage.position.x = CAGE.x + Math.sin(t * 90) * 0.07 * t));
          }, events: [[0.7, () => fx.impactSparks(V(CAGE.x + 1, 2, CAGE.z + 1), 1, [COLORS.curse, 0xffffff])], [1.4, () => fx.impactSparks(V(CAGE.x - 1, 2.6, CAGE.z + 1), 1.4, [COLORS.curse, 0xffffff])], [2.1, () => {
            magic.cage.visible = false;
            princess.npc.act('cheer');
            fx.particles.emit('star_08', { at: V(CAGE.x, 2, CAGE.z), radius: 1.4, speed: [5, 11], gravity: 10, life: [0.7, 1.2], size: [0.7, 0.1], color: [0xc58bff, 0xffffff, PINK], count: 44, spin: [-6, 6] });
            fx.pillar(CAGE, { radius: 2, height: 34, life: 2.2, color: PINK });
            fx.ground(sprite('circle_03'), CAGE, { size: [1, 24], life: 0.9, growTime: 0.9, hold: 0.2, color: PINK });
            fx.flash(V(CAGE.x, 2, CAGE.z + 1), PINK, 80, 2.5);
            fx.shake(0.7);
          }]] },
          { time: 3.4, from: V(CAGE.x - 7.4, 1.7, CAGE.z + 0.2), to: V(CAGE.x - 6.8, 1.7, CAGE.z + 0.5), look: V(CAGE.x - 2.6, 1.2, CAGE.z + 2), lookTo: V(CAGE.x - 4.5, 1.4, CAGE.z + 3.5), say: ['Putri Kirana', `${name()}! Kamu benar-benar datang!`], start() {
            princess.npc.act('run');
            go(princess.npc.root, meet, 1.7);
          }, events: [[1.7, () => princess.npc.act('cheer')], [1.9, () => glitter(V(meet.x, 2, meet.z), PINK, 26, 1.6)]] },
          { time: 4.6, from: V(CAGE.x - 6.5, 1.9, CAGE.z + 0.3), to: V(CAGE.x - 6.2, 1.8, CAGE.z + 0.8), look: V(CAGE.x - 4.6, 1.6, CAGE.z + 3.6), card: ['Putri Kirana', 'bebas dari kutukan'], say: ['Putri Kirana', 'Aku ikut kamu. Ayo pulang ke desa dan temui Kakek Tobi!'], start() {
            princess.npc.act('idle');
            face(princess.npc.root, stand);
          } },
        ],
        finish() {
          boss.vanish();
          magic.cage.position.copy(CAGE);
          standHero(stand.x, stand.z, meet);
        },
      };
    },

    // The whole village celebrates, and the curse on the southern road breaks.
    perayaan() {
      const crowd = ['Kakek Tobi', 'Komandan Kaila', 'Pandai Besi', 'Pedagang', 'Pengembara'].map(npc);
      const homes = crowd.map(({ root }) => [root.position.clone(), root.rotation.y]);
      const middle = V(0, 0, 12), colors = [0xff6f9f, 0xffd45a, 0x6fd0ff, 0x8df08a, 0xc58bff];
      const show = (seconds) => fx.repeat(seconds, 0.32, (t) => firework(V(middle.x + random(15), 12 + random(3), middle.z - 8 + random(8)), colors[Math.round(t / 0.32) % 5]));
      return {
        mood: 'night', back: 'black',
        shots: [
          { veil: 'black', time: 5.4, from: V(-1.8, 1.6, 24.5), to: V(-0.6, 1.5, 20.5), look: V(0, 4.6, 11), lookTo: V(0, 3.2, 11), fov: 54, say: ['Kakek Tobi', `Putri Kirana selamat! Hidup ${name()}!`], start() {
            standHero(-1.2, 12.4, V(-2, 0, 20));
            place(princess.npc, V(1.2, 0, 12.4), V(-1, 0, 20));
            princess.npc.act('cheer');
            crowd.forEach((who, i) => {
              const a = (i - 2) * 0.62;
              place(who, V(Math.sin(a) * 4.6, 0, 12 - Math.cos(a) * 2.6), V(-1, 0, 20));
              who.act('cheer');
            });
            player.cheer();
            show(9);
          } },
          { time: 4.6, path: new THREE.CatmullRomCurve3([V(6, 3, 20), V(9, 7, 16), V(7, 12, 24)]), look: V(0, 3, 12), lookTo: V(0, 9, 4), fov: 60, say: ['Putri Kirana', 'Terima kasih, semuanya. Selama kutukan di jalan selatan masih ada, aku belum bisa pulang…'] },
          { veil: 'black', time: 3.2, from: V(-5, 2, ROAD_LOCK - 17), to: V(-3, 2.4, ROAD_LOCK - 13), look: V(0, 3, ROAD_LOCK), start() {
            light('dusk');
            magic.curse.visible = true;
            magic.veil.uniforms.uShow.value = 1;
          }, events: [[1.2, () => curseBolt(V(-3, 3, ROAD_LOCK))], [2, () => curseBolt(V(3, 3, ROAD_LOCK), 1)], [2.6, () => {
            fx.flash(V(0, 3, ROAD_LOCK - 2), 0xffffff, 90, 2);
            fx.shake(0.8);
            light(null);
            for (const x of [-7, -3.5, 0, 3.5, 7]) {
              glitter(V(x, 3, ROAD_LOCK), [COLORS.curse, PINK, 0xffffff], 22, 2.4);
              fx.pillar(V(x, 0, ROAD_LOCK), { radius: 1.2, height: 20, life: 1.8, color: GOLD });
            }
            cutscene.animate(1.6, (t) => (magic.veil.uniforms.uShow.value = 1 - t));
          }]] },
          { time: 4.8, path: new THREE.CatmullRomCurve3([V(-3, 2.4, ROAD_LOCK - 13), V(0, 4, ROAD_LOCK + 2), V(2, 8, ROAD_LOCK + 24)]), look: V(0, 3, ROAD_LOCK + 8), lookTo: V(24, 4, ROAD_LOCK + 66), fov: 54, card: ['Jalan ke Kota Arunika', 'jalannya terbuka'] },
        ],
        finish() {
          crowd.forEach((who, i) => {
            who.relax();
            who.root.position.copy(homes[i][0]);
            who.root.rotation.y = homes[i][1];
          });
          standHero(-0.4, 11, V(1.6, 0, 4));
        },
      };
    },

    // First steps on the long road: what lies ahead.
    jalan() {
      const flight = (id, words, high = 7) => {
        const { x, z, r, name: title, home } = PLACES[id];
        return { veil: 'black', time: words ? 4.6 : 3.4, from: V(x - r * 0.75, high + 4, z - r * 0.8), to: V(x - r * 0.4, high, z - r * 0.5), look: V(x, 1.5, z), fov: 54, card: [title, home], say: words, start() {
          light(null);
          for (const e of enemies) {
            if (!e.type.pet || Math.hypot(e.home.x - x, e.home.z - z) > r * 1.6 || e.state === 'dead') continue;
            e.root.visible = true;
          }
        } };
      };
      return {
        back: 'black',
        shots: [
          flight('meadow', ['Putri Kirana', 'Gerbang kotaku disegel enam kristal. Enam hewan liar bisa membukanya.']),
          flight('grove', ['Putri Kirana', 'Kalahkan mereka, ambil telurnya, lalu tetaskan. Mereka akan jadi sahabatmu.'], 13),
          flight('lake'), flight('lair', null, 9),
          { veil: 'black', time: 4.4, start: () => light(null), from: V(-9, 4, WILD_END - 30), to: V(-3, 5, WILD_END - 18), look: V(0, 8, WILD_END), lookTo: V(0, 10, WILD_END), fov: 52, card: ['Enam Sahabat Arunika', 'miliki semua jenis pet untuk membuka gerbang'] },
        ],
      };
    },

    // Six lights fly home and the gate of Arunika opens.
    gerbang() {
      const from = V(player.position.x, 1.6, player.position.z), colors = Object.values(PETS).map((pet) => pet.color);
      const light = (i) => () => {
        const to = magic.crystals[i].gem.position, at = V(0, 0, 0);
        cutscene.animate(1.1, (t) => {
          at.lerpVectors(from, to, t * t).add(V(Math.sin(t * 9 + i) * (1 - t) * 1.6, Math.sin(t * Math.PI) * 2.5, 0));
          fx.particles.emit('light_01', { at, size: [1.9, 0.3], life: 0.55, color: colors[i] });
          fx.particles.emit('star_04', { at, radius: 0.3, speed: [0.3, 1], life: [0.5, 0.9], size: [0.5, 0], color: [colors[i], 0xffffff] });
          if (t < 1) return;
          fx.impactSparks(to, 2, [colors[i], 0xffffff]);
          magic.crystals[i].lit = 2.4;
          fx.shake(0.15);
        });
      };
      return {
        back: 'white',
        shots: [
          { time: 6.4, from: V(-7, 3, WILD_END - 24), to: V(-3, 4, WILD_END - 20), look: V(0, 5, WILD_END - 2), lookTo: V(0, 9.5, WILD_END - 2), fov: 54, start() {
            magic.open = false;
            magic.swing = 0;
            player.cheer();
          }, events: [0.8, 1.6, 2.4, 3.2, 4, 4.8].map((t, i) => [t, light(i)]) },
          { time: 4.6, from: V(-2.4, 1.5, WILD_END - 15), to: V(-0.6, 2.6, WILD_END - 8), look: V(0, 4.5, WILD_END + 2), start() {
            magic.open = true;
            fx.shake(0.9);
            fx.flash(V(0, 3, WILD_END - 3), 0xffe9b0, 80, 0.7);
            fx.dustRing(V(0, 0, WILD_END - 2), 24, 1.6);
            for (const x of [-4, 0, 4]) fx.pillar(V(x, 0, WILD_END + 1), { radius: 1.6, height: 30, life: 3, color: GOLD });
            fx.repeat(4, 0.06, () => fx.particles.emit('star_04', { at: V(0, 3, WILD_END), radius: 4, up: [0.4, 2], vel: V(0, 0, -3), life: [0.9, 1.7], size: [0.5, 0], color: [GOLD, 0xffffff] }));
          } },
          { time: 3.6, from: V(-0.6, 2.6, WILD_END - 8), to: V(0, 3.4, WILD_END + 7), look: V(0, 4.5, WILD_END + 2), lookTo: V(0, 6, city.z), fov: 56, card: ['Gerbang Arunika', 'terbuka untuk selamanya'] },
        ],
      };
    },

    // Welcome to the town of morning light.
    kota() {
      const { x, z } = city, met = V(player.position.x + 0.8, 0, player.position.z + 3), home = player.position.clone();
      return {
        back: 'white',
        shots: [
          { time: 5.6, path: new THREE.CatmullRomCurve3([V(-3, 5, 604), V(0, 10, 622), V(10, 13, 634), V(17, 10, z - 2)]), look: V(x, 3, z - 6), lookTo: V(x, 3, z), fov: 56, card: [city.name, city.home], start: () => place(princess.npc, met, player.position) },
          { time: 5, path: new THREE.CatmullRomCurve3([V(17, 10, z - 2), V(14, 8, z + 16), V(-4, 7, z + 26)]), look: V(x, 3, z), lookTo: V(x, 13, 706), fov: 54, say: ['Putri Kirana', 'Air mancur, pasar, perpustakaan… dan di sana istana ayahku.'] },
          { veil: 'white', time: 5, from: V(met.x + 4, 2, met.z - 0.6), to: V(met.x + 3.4, 1.9, met.z - 1), look: V(met.x - 0.4, 1.5, met.z - 1.5), say: ['Putri Kirana', `Selamat datang di rumahku, ${name()}! Masuklah ke mana pun kamu suka. Aku menunggumu di istana.`], start() {
            place(princess.npc, met, player.position);
            princess.npc.act('wave');
            standHero(home.x, home.z, met);
            glitter(V(met.x, 2, met.z), PINK, 20, 1.6);
          } },
        ],
      };
    },

    // ---- Bab 3: Kalaraksa ----------------------------------------------------------

    // The king tells where the shadows come from: a door under the palace, and what sleeps beyond it.
    kalaraksa() {
      const king = npc('Raja Baskara').root.position, door = world.lamaDoor, nest = V(NX, NTOP + 2, NZ);
      return {
        back: 'black',
        shots: [
          { time: 4.6, from: V(king.x + 4.2, 2.1, king.z + 6.4), to: V(king.x + 3, 1.9, king.z + 4.8), look: V(king.x, 1.9, king.z), say: ['Raja Baskara', 'Bayangan yang menyerbu gerbang itu tidak datang dari hutan. Mereka merayap dari bawah istanaku sendiri.'] },
          { veil: 'black', time: 4.8, from: V(door.x - 6.4, 1.8, door.z + 2.6), to: V(door.x - 4.4, 1.9, door.z + 1.2), look: V(door.x, 1.9, door.z), say: ['Raja Baskara', 'Di balik pintu bersegel ini ada Arunika Lama, kota leluhur kami yang dibakar seratus tahun lalu.'], events: [[1, () => {
            glitter(V(door.x - 0.4, 2, door.z), [PURPLE, 0xffffff], 26, 1.4);
            fx.flash(V(door.x - 1, 2, door.z), PURPLE, 40, 3);
          }]] },
          { veil: 'black', time: 5.6, path: new THREE.CatmullRomCurve3([V(NX + 40, NTOP + 18, NZ + 44), V(NX + 24, NTOP + 12, NZ + 26), V(NX + 14, NTOP + 6, NZ + 14)]), look: nest, lookTo: V(NX, NTOP + 3, NZ - 2), fov: 52, card: ['Naga Kalaraksa', 'tidur di pulau tertinggi'], say: ['Raja Baskara', 'Dan di atas reruntuhannya tidur Kalaraksa, naga bayangan. Napasnya yang membangkitkan para bayangan itu.'], start() {
            light('lama');
            dragon.sleep();
          }, events: [[2.4, () => curseBolt(V(NX + 6, NTOP, NZ + 4), 0.7)], [3.6, () => fx.flash(nest, PURPLE, 80, 2)]] },
          { veil: 'black', time: 4.4, from: V(king.x - 3.6, 2, king.z + 5.4), to: V(king.x - 2.8, 1.9, king.z + 4.4), look: V(king.x, 1.8, king.z), say: ['Raja Baskara', 'Kunci pintunya dibawa Ksatria Bayang. Tanyai pustakawan, kapten, dan Empu Baja. Bersiaplah dulu, {nama}.'.replace('{nama}', name())], start: () => light(null) },
        ],
      };
    },

    // The first steps into the old city: a flight over it, the lanterns, and the nest.
    lama() {
      const { x, z } = LAMA, gate = V(LAMA_EXIT.x, 0, LAMA_EXIT.z), statue = world.garuda;
      return {
        mood: 'lama', back: 'black',
        shots: [
          { time: 5.4, path: new THREE.CatmullRomCurve3([V(gate.x + 4, 3, gate.z - 4), V(gate.x + 2, 9, gate.z - 30), V(x + 8, 16, altar.z + 22)]), look: V(x, 4, altar.z), lookTo: V(statue.x, statue.y, statue.z), fov: 56, card: ['Arunika Lama', 'kota tua dalam malam abadi'], start: () => dragon.sleep() },
          { veil: 'black', time: 4.6, from: V(east.x - 10, 7, east.z + 9), to: V(east.x - 7, 5, east.z + 6), look: V(east.x, 3.2, east.z), start() {
            for (const e of enemies) if (e.type.id === 'lentera' && e.alive) e.root.visible = true;
          }, say: ['Roh Garuda', 'Siapa yang datang membawa cahaya fajar? Tiga lentera di kota ini memenjarakan cahayaku.'], events: [[1.2, () => curseBolt(V(east.x, 4, east.z), 0.7)]] },
          { veil: 'black', time: 4.6, path: new THREE.CatmullRomCurve3([V(NX - 34, NTOP + 4, NZ + 30), V(NX - 20, NTOP + 10, NZ + 22), V(NX - 8, NTOP + 14, NZ + 18)]), look: V(NX, NTOP + 2, NZ), fov: 50, say: ['Roh Garuda', 'Dan dia… Kalaraksa. Tanpa sayap, tak ada yang bisa mencapai sarangnya.'], events: [[2, () => fx.flash(V(NX, NTOP + 4, NZ), PURPLE, 70, 2)]] },
          { veil: 'black', time: 4.2, from: V(statue.x + 1.6, 3.2, statue.z + 16), to: V(statue.x + 0.8, 4.4, statue.z + 12.5), look: statue.clone().setY(5), card: ['Altar Garuda', 'temui Roh Garuda di tengah kota'], say: ['Roh Garuda', 'Kemarilah, ke altar di tengah kota. Aku menunggumu.'], start: () => glitter(statue.clone(), [GOLD, 0xffffff], 30, 2) },
        ],
      };
    },

    // The garuda's light comes home, and the hero gets the Sayap Fajar and becomes winged.
    sayap() {
      const statue = world.garuda, spirit = npc('Roh Garuda'), stand = V(altar.x - 2.6, 0, altar.z + 6), color = hero.kind.colors.main;
      const aim = V(stand.x, 2, stand.z), follow = (seconds) => cutscene.animate(seconds, () => aim.set(player.position.x, player.position.y + 1.4, player.position.z));
      return {
        mood: 'lama', back: 'white',
        shots: [
          { veil: 'black', time: 4.4, from: V(stand.x + 5, 2.2, stand.z + 6), to: V(stand.x + 3.6, 2, stand.z + 4.4), look: V(statue.x, 4, statue.z), say: ['Roh Garuda', 'Tiga cahaya telah pulang. Sekarang terimalah bulu-bulu terakhirku.'], start() {
            standHero(stand.x, stand.z, statue);
            spirit.act('cheer');
            for (let i = 0; i < 3; i++) fx.pillar(V(altar.x + Math.sin(i * 2.1) * 6, 0, altar.z + Math.cos(i * 2.1) * 6), { radius: 1, height: 24, life: 2.4, color: GOLD });
          }, events: [[1.5, () => {
            fx.flash(statue, GOLD, 90, 3);
            glitter(statue.clone(), [GOLD, 0xffffff], 40, 3);
            fx.shake(0.5);
          }]] },
          { time: 4.4, from: V(stand.x - 4.4, 1.2, stand.z + 4), to: V(stand.x - 3, 1.6, stand.z + 2.8), look: V(stand.x, 1.6, stand.z), lookTo: V(stand.x, 2.6, stand.z), start() {
            const from = statue.clone(), at = V(0, 0, 0), to = V(stand.x, 1.6, stand.z);
            cutscene.animate(2.2, (t) => {
              at.lerpVectors(from, to, t * t).y += Math.sin(t * Math.PI) * 3;
              fx.particles.emit('light_01', { at, size: [3, 0.6], life: 0.5, color: GOLD });
              fx.particles.emit('feather', { at, radius: 0.8, speed: [0.5, 2], gravity: 1, life: [0.6, 1.2], size: [0.5, 0.3], color: [GOLD, 0xffffff, color], additive: false, spin: [-3, 3] });
            });
            player.cheer('raise');
          }, events: [[2.3, () => {
            fx.pillar(stand, { radius: 2, height: 34, life: 1.6, color: GOLD });
            fx.flash(V(stand.x, 2, stand.z), 0xffffff, 90, 2);
            fx.particles.emit('feather', { at: V(stand.x, 2, stand.z), radius: 1.6, speed: [2, 6], gravity: 1.5, life: [1, 1.8], size: [0.7, 0.4], color: [GOLD, 0xffffff, color], additive: false, spin: [-4, 4], count: 30 });
          }]] },
          { time: 4.8, path: new THREE.CatmullRomCurve3([V(stand.x - 3, 1.4, stand.z + 5.6), V(stand.x + 1, 3.4, stand.z + 7.4), V(stand.x + 5, 6.4, stand.z + 7)]), look: aim, fov: 54, card: ['Sayap Fajar', 'tekan R untuk berubah wujud'], start() {
            if (!player.form) player.transform(true, game);
            follow(9);
          } },
          { time: 3.6, from: V(stand.x + 5, 6.4, stand.z + 7), to: V(stand.x + 4, 7.4, stand.z + 5.4), look: aim, say: ['Roh Garuda', 'Dengan sayap, sihirmu menjangkau jauh. Tempa sayapmu dengan bulu fajar agar makin kuat.'] },
        ],
        finish() {
          spirit.relax();
          if (!player.form) player.transform(true, game);
        },
      };
    },

    // Kalaraksa opens his eyes.
    naga() {
      const nest = V(NX, NTOP, NZ), d = dragon.position;
      return {
        mood: 'lama',
        shots: [
          { time: 3, from: V(NX + 12, NTOP + 3, NZ + 12), to: V(NX + 9, NTOP + 4, NZ + 9), look: V(NX, NTOP + 3, NZ - 2), start: () => dragon.sleep(), events: [[1.4, () => {
            fx.flash(V(d.x, d.y + 5, d.z + 2), PURPLE, 70, 2);
            fx.shake(0.4);
          }]] },
          { time: 3.6, from: V(NX - 6, NTOP + 2, NZ + 16), to: V(NX - 4, NTOP + 3, NZ + 13), look: V(NX, NTOP + 4, NZ - 3), lookTo: V(NX, NTOP + 9, NZ - 3), fov: 58, card: [dragon.name, dragon.type.title], start() {
            dragon.roar(fx);
            const from = d.y;
            cutscene.animate(3, (t) => (d.y = from + t * 7));
          }, events: [[0.6, () => curseBolt(V(NX + 8, NTOP, NZ + 2), 1)], [1.2, () => curseBolt(V(NX - 8, NTOP, NZ - 3), 1)], [1.8, () => fx.dustRing(nest, 18, 1.4)]] },
        ],
      };
    },

    // The dragon falls, the curse lifts and dawn comes to the old city.
    runtuh() {
      const d = dragon.position.clone(), fall = dragon.position, statue = world.garuda;
      return {
        mood: 'lama', back: 'white',
        shots: [
          { time: 4.4, path: new THREE.CatmullRomCurve3([V(d.x + 26, d.y + 8, d.z + 26), V(d.x + 32, d.y + 2, d.z + 12), V(d.x + 30, Math.max(6, d.y - 8), d.z + 2)]), look: fall, fov: 52, start() {
            dragon.root.visible = true;
            const from = fall.y;
            cutscene.animate(3.2, (t) => (fall.y = Math.max(0, from - t * t * from)));
            fx.repeat(3.6, 0.18, () => fx.deathSoul(fall.clone().add(V(random(6), 3 + Math.random() * 6, random(6)))));
          }, events: [[3.2, () => {
            burst(fx, fall.clone().setY(2), { size: 4, colors: { deep: 0x2a0a52, main: PURPLE, hot: 0xf0dcff } });
            fx.shake(1);
          }]] },
          { veil: 'white', time: 5.2, path: new THREE.CatmullRomCurve3([V(LAMA.x + 30, 10, LAMA.z + 60), V(LAMA.x + 10, 26, LAMA.z + 10), V(NX + 30, NTOP + 20, NZ + 30)]), look: V(LAMA.x, 6, LAMA.z), lookTo: V(NX, NTOP, NZ), fov: 58, card: ['Fajar di Arunika Lama', 'kutukan seratus tahun telah patah'], start() {
            dragon.root.visible = false;
            light('dawn');
            for (const p of [east, west, north, altar]) fx.pillar(V(p.x, 0, p.z), { radius: 1.6, height: 40, life: 3, color: GOLD });
          } },
          { time: 4.2, from: V(statue.x + 1.6, 3.2, statue.z + 16), to: V(statue.x + 0.8, 4.4, statue.z + 12.5), look: statue.clone().setY(5), say: ['Roh Garuda', `Kau berhasil, ${name()}. Pulanglah, kabarkan pada Raja Baskara bahwa fajar telah kembali.`], start: () => glitter(statue.clone(), [GOLD, 0xffffff], 40, 3) },
        ],
        finish() {
          dragon.root.visible = false;
        },
      };
    },

    // Arunika celebrates the end of the shadows.
    fajar() {
      const home = player.position.clone(), turn = player.facing, F = city, stand = V(F.x - 1.3, 0, F.z + 9), her = V(F.x + 1.3, 0, F.z + 9), crowd = V(F.x, 0, F.z + 20); // north of the fountain
      const colors = [0xff6f9f, 0xffd45a, 0x6fd0ff, 0x8df08a, 0xc58bff];
      return {
        mood: 'night', back: 'black',
        shots: [
          { veil: 'black', time: 5.2, from: V(F.x - 2.2, 2.4, F.z + 20), to: V(F.x - 0.8, 2, F.z + 16), look: V(F.x, 6, F.z), lookTo: V(F.x, 2.2, F.z + 8), fov: 54, say: ['Putri Kirana', `Bayangan sudah pergi! Arunika bebas, dan itu berkat kamu, ${name()}!`], start() {
            standHero(stand.x, stand.z, crowd);
            place(princess.npc, her, crowd);
            princess.npc.act('cheer');
            player.cheer();
            fx.repeat(10, 0.34, (t) => firework(V(plaza.x + random(16), 14 + random(3), plaza.z - 6 + random(10)), colors[Math.round(t / 0.34) % 5]));
          } },
          { time: 4.6, path: new THREE.CatmullRomCurve3([V(plaza.x + 8, 3, plaza.z + 12), V(plaza.x + 12, 8, plaza.z), V(plaza.x + 6, 14, plaza.z - 14)]), look: V(plaza.x, 3, plaza.z), lookTo: V(plaza.x, 12, plaza.z - 30), fov: 60, say: ['Putri Kirana', 'Ayah bilang, di seberang lautan masih ada negeri yang menunggu cahaya fajar…'] },
          { time: 4.4, from: V(F.x + 2.2, 1.8, F.z + 14.5), to: V(F.x + 1.6, 1.7, F.z + 13), look: V(F.x + 0.4, 1.5, F.z + 9), card: ['Bab 3 selesai', 'Arunika bebas dari bayangan'], say: ['Putri Kirana', 'Kalau saatnya tiba, sayapmu akan membawamu ke sana. Aku ikut, ya!'], start: () => glitter(V(her.x, 2, her.z), PINK, 24, 1.6) },
        ],
        finish() {
          princess.npc.relax();
          player.position.copy(home);
          player.facing = player.facingTarget = turn;
        },
      };
    },
  };
}
