export function moveGnomeToward(gnome, tx, ty, dt, speed) {
  const dx = tx - gnome.x;
  const dy = ty - gnome.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= speed * dt + 2) {
    gnome.x = tx;
    gnome.y = ty;
    return true;
  }
  gnome.x += (dx / dist) * speed * dt;
  gnome.y += (dy / dist) * speed * dt;
  if (Math.abs(dx) > 1) gnome.facing = dx >= 0 ? 1 : -1;
  gnome.walkPhase += dt * 11;
  return false;
}

export function updateGnomeTasks(world, dt, speedMult, stations) {
  const gnome = world.gnome;

  if (world.state.dungeon.active) {
    const well = stations.well;
    const dist = Math.hypot(well.x - gnome.x, well.y - gnome.y);
    if (dist > 8) {
      moveGnomeToward(gnome, well.x, well.y, dt, 145 * speedMult);
      gnome.actionLabel = 'Indo ao Poço';
      gnome.inWell = false;
    } else {
      gnome.inWell = true;
      gnome.actionLabel = 'Explorando Poço';
    }
    return;
  }
  gnome.inWell = false;

  if (!world.currentTask && world.taskQueue.length > 0) {
    world.currentTask = world.taskQueue.shift();
    gnome.state = 'moving';
    gnome.targetX = world.currentTask.x;
    gnome.targetY = world.currentTask.y;
    gnome.actionLabel = world.currentTask.movingLabel || 'A caminho';
  }

  if (world.currentTask) {
    if (gnome.state === 'moving') {
      const arrived = moveGnomeToward(
        gnome,
        world.currentTask.x,
        world.currentTask.y,
        dt,
        145 * speedMult
      );
      if (arrived) {
        gnome.state = 'working';
        gnome.workTimer = (world.currentTask.duration || 0.85) / speedMult;
        gnome.actionLabel = world.currentTask.workingLabel || 'Trabalhando';
      }
    } else if (gnome.state === 'working') {
      gnome.workTimer -= dt;
      gnome.walkPhase += dt * 9;
      if (gnome.workTimer <= 0) {
        const doneTask = world.currentTask;
        world.currentTask = null;
        gnome.state = 'idle';
        gnome.actionLabel = 'Passeando';
        if (doneTask.onComplete) doneTask.onComplete();
      }
    }
    return;
  }

  gnome.idleTimer -= dt;
  const distIdle = Math.hypot(gnome.targetX - gnome.x, gnome.targetY - gnome.y);
  if (distIdle > 6) {
    moveGnomeToward(gnome, gnome.targetX, gnome.targetY, dt, 62 * speedMult);
    gnome.actionLabel = 'Passeando';
  } else {
    gnome.actionLabel = 'Cachimbo & Pausa';
    if (gnome.idleTimer <= 0) {
      gnome.idleTimer = 2.5 + Math.random() * 3.5;
      const spots = [
        { x: 510, y: 780 },
        { x: 530, y: 890 },
        { x: 960, y: 810 },
        { x: 740, y: 650 },
        { x: 750, y: 980 }
      ];
      const pick = spots[Math.floor(Math.random() * spots.length)];
      gnome.targetX = pick.x + (Math.random() - 0.5) * 35;
      gnome.targetY = pick.y + (Math.random() - 0.5) * 25;
    }
  }
}
