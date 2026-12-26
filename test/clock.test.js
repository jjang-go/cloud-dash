'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {createLobby} = require('../server/rooms');

function startRoom() {
  const start = 12345.75;
  let now = start;
  const lobby = createLobby(() => now);
  const {code, token} = lobby.dispatch({op: 'create'});
  const guest = lobby.dispatch({op: 'join', code});
  const {game} = lobby.dispatch({op: 'start', code, token});
  const room = lobby.rooms.get(code);
  function advance(ms) {
    now = start + ms;
    lobby.advance();
  }
  function sync(seq, input, key = token) {
    return lobby.dispatch({op: 'sync', token: key, code, seq, ...input});
  }
  return {room, game, guest, advance, sync};
}

test('60 simulation ticks per second, three-second countdown, no double counting on polls', () => {
  const {room, game, guest, advance, sync} = startRoom();
  let seq = 0;
  for (const ms of [0, 16, 17, 100, 501, 1000, 2000, 2999, 3000, 4000, 10000]) {
    advance(ms);
    sync(++seq, {});
    sync(seq, {}, guest.token);
    assert.equal(room.ticks, Math.floor(ms * 60 / 1000), 'time in ms = ' + ms);
    assert.ok(Math.abs(game.countdown - Math.max(0, 3 - room.ticks / 60)) < 1e-9);
    assert.ok(Math.abs(game.elapsed - Math.max(0, room.ticks / 60 - 3)) < 1e-9);
    if (ms <= 3000) assert.ok(game.crew.every(r => r.z === 0));
    if (ms === 3000) assert.equal(game.countdown, 0);
    if (ms === 4000) assert.ok(game.crew.every(r => r.z > 0 && r.z < 60));
    assert.equal(game.done, 0);
    assert.equal(game.results, null);
  }
});

test('lost input goes neutral, then switches to AI and returns to human control', () => {
  const {room, advance, sync} = startRoom();
  advance(3000);
  sync(1, {x: 1, boost: true});
  const tick = room.sim.tick;
  let lastInput;
  room.sim.tick = (dt, inputs) => {
    lastInput = inputs[0];
    tick(dt, inputs);
  };
  advance(3450);
  assert.equal(lastInput.x, 1);
  assert.equal(lastInput.boost, true);
  advance(3500);
  assert.deepEqual(lastInput, {});
  advance(5500);
  assert.deepEqual(lastInput, {});
  advance(5550);
  assert.equal(lastInput.auto, true);
  sync(2, {x: -1});
  advance(5600);
  assert.equal(lastInput.x, -1);
  assert.equal(lastInput.auto, undefined);
});
