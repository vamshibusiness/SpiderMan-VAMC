// Central tuning values. All distances are in CSS pixels (1 world unit == 1 px
// horizontally), all times in seconds.
export const CONFIG = {
  // ---- cursor spider -------------------------------------------------------
  spider: {
    scale: 1.6,           // model units -> px. Leg span ends up ~85 x 125 px.
    maxSpeed: 290,         // px/s  hard cap, the spider NEVER walks faster
    accel: 285,            // px/s^2 speeding up
    decel: 295,            // px/s^2 braking (used for the arrival curve too)
    maxTurnRate: 2.4,     // rad/s  (~137 deg/s)
    turnAccel: 9,         // rad/s^2 how quickly the turn rate itself can change
    startRadius: 26,      // starts walking when pointer is further than this
    stopRadius: 9,        // stops when it is this close to the pointer
    margin: 40,           // keeps the target this far inside the screen
    // The (symmetry-fixed) walk clip moves its planted feet ~35 model units/s along the ground at
    // timeScale 1 (measured from the foot bones). Used to sync leg speed to body speed.
    clipFootSpeed: 35,
    cameraTiltDeg: 16,    // tilt of the camera away from straight-down
  },
  // ---- falling spiders -----------------------------------------------------
  falling: {
    maxAlive: 7,
    spawnMin: 2.2,
    spawnMax: 6.5,
  },
  // ---- performance ---------------------------------------------------------
  perf: {
    spiderFps: 60,        // cap for the 3D spider + falling spiders
    posterFps: 30,        // cap for the poster shader (breathing is slow)
    maxPixelRatio: 2,
  },
};
