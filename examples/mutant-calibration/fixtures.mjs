import assert from 'node:assert/strict';

// Synthetic feature: a user may create at most two bots.
const LIMIT = 2;

function makeStore({refusal = 'Limit reached', enforce = true, status = 409, buttonAtLimit = false} = {}) {
  const bots = [];
  return {
    screen: () => ({canCreate: buttonAtLimit || bots.length < LIMIT, count: bots.length}),
    create(name) {
      if (enforce && bots.length >= LIMIT) return {status, message: refusal};
      bots.push(name);
      return {status: 201, message: 'Created'};
    },
  };
}

export const createStore = () => makeStore();

export const mutants = [
  {name: 'reworded refusal', kind: 'equivalent', create: () => makeStore({refusal: 'You already have two bots'})},
  {name: 'different refusal code', kind: 'equivalent', create: () => makeStore({status: 422})},
  {name: 'limit only hides the button', kind: 'faulty', create: () => makeStore({enforce: false})},
  {name: 'button stays visible at the limit', kind: 'faulty', create: () => makeStore({buttonAtLimit: true})},
];

function fill(createImplementation) {
  const store = createImplementation();
  for (let index = 0; index < LIMIT; index++) assert.equal(store.create(`bot-${index}`).status, 201);
  return store;
}

const hidesButton = (create) => assert.equal(fill(create).screen().canCreate, false);

export const suites = {
  calibrated: {
    'the button disappears at the limit': hidesButton,
    'the server refuses a request past the limit': (create) => {
      const store = fill(create);
      const {status} = store.create('one too many');
      assert.ok(status >= 400 && status < 500, `unexpected status ${status}`);
      assert.equal(store.screen().count, LIMIT);
    },
  },
  tiedToWording: {
    'the button disappears at the limit': hidesButton,
    'the refusal has the exact text': (create) =>
      assert.deepEqual(fill(create).create('one too many'), {status: 409, message: 'Limit reached'}),
  },
  screenOnly: {'the button disappears at the limit': hidesButton},
};
