import * as THREE from 'three';

// What the archer and the mage let fly: arrows and fireballs. They hit the first enemy in their
// way (or all of them, with `pierce`), and walls and trees stop them.
const STEP = 0.7; // longest jump between two looks for enemies
const want = new THREE.Vector3();

export class Shots {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
  }

  // from, dir: where it starts and flies · speed: units per second · reach: how wide it hits
  // mesh: flies along · target + turn: bends toward this enemy (radians per second)
  // fly(dt, shot): every frame · hit(enemy, shot) · end(shot): it stopped somewhere
  fire({ from, dir, mesh, speed = 34, reach = 0.5, life = 0.7, ...rest }) {
    const shot = { at: from.clone(), dir: dir.clone().normalize(), mesh, speed, reach, life, age: 0, struck: new Set(), ...rest };
    if (mesh) {
      this.scene.add(mesh);
      this.place(shot);
    }
    this.list.push(shot);
    return shot;
  }

  place({ mesh, at: spot, dir }) {
    mesh.position.copy(spot);
    mesh.lookAt(want.copy(spot).add(dir)); // a mesh looks along +z
  }

  update(dt, { enemies, world }) {
    if (dt === 0) return;
    this.list = this.list.filter((shot) => {
      shot.age += dt;
      const { target, turn } = shot;
      if (turn && target?.alive) {
        want.copy(target.chest).sub(shot.at).normalize();
        shot.dir.lerp(want, Math.min(1, turn * dt)).normalize();
      }
      const length = shot.speed * dt, steps = Math.ceil(length / STEP);
      const blocked = !shot.ghost && world.clearDistance(shot.at, shot.dir, length + 0.2) <= length;
      let over = blocked || shot.age > shot.life;
      for (let i = 0; i < steps && !over; i++) {
        shot.at.addScaledVector(shot.dir, length / steps);
        if (shot.at.y < 0.1) over = true;
        for (const e of enemies) {
          if (over || !e.alive || shot.struck.has(e)) continue;
          const middle = e.chest;
          if (Math.hypot(middle.x - shot.at.x, middle.z - shot.at.z) > e.radius + shot.reach || Math.abs(middle.y - shot.at.y) > middle.y + 0.5) continue;
          shot.struck.add(e);
          shot.hit?.(e, shot);
          over = !shot.pierce;
        }
      }
      if (shot.mesh) this.place(shot);
      shot.fly?.(dt, shot);
      if (!over) return true;
      shot.end?.(shot);
      shot.mesh?.removeFromParent();
      return false;
    });
  }
}
