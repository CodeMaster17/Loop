/**
 * @jest-environment node
 */
import { openTestDb } from '../../../test/nodeDb';
import { MIGRATIONS, migrate } from '../migrations';
import {
  bitsFromSlots, dishesNeedingPhoto, getCook, getSettings, listDishes, listIngredients, rejectDishPhoto, saveCook,
  slotsFromBits, summary, updateSettings,
} from '../repo';
import { isRemovedDish } from '../../domain/ingredients';
import { collectSeedDishes, seedIfEmpty } from '../seed';

async function fresh() {
  const db = openTestDb();
  await migrate(db);
  return db;
}

describe('migrations', () => {
  it('runs every migration and records the version', async () => {
    const db = openTestDb();
    expect(await migrate(db)).toBe(MIGRATIONS.length);
    const v = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    expect(v?.user_version).toBe(MIGRATIONS.length);
  });

  it('is a no-op when run again', async () => {
    const db = await fresh();
    expect(await migrate(db)).toBe(MIGRATIONS.length);
    const cooks = await db.getAllAsync('SELECT * FROM cook');
    expect(cooks).toHaveLength(1);
  });

  it('creates default schedules with grocery on Friday', async () => {
    const db = await fresh();
    const rows = await db.getAllAsync<{ kind: string; time_hhmm: string; weekday: number | null }>('SELECT kind, time_hhmm, weekday FROM schedules ORDER BY kind');
    expect(rows.map((r) => r.kind)).toEqual(['dinner_today', 'grocery', 'next_day', 'soak']);
    expect(rows.find((r) => r.kind === 'grocery')?.weekday).toBe(5);
  });

  it('enforces the bulk/weekly check', async () => {
    const db = await fresh();
    await expect(db.runAsync("INSERT INTO ingredients (key, name, buy_mode) VALUES ('x', 'X', 'monthly')")).rejects.toThrow();
  });
});

describe('seed', () => {
  it('seeds every library dish once, with ingredients and pantry rows', async () => {
    const db = await fresh();
    expect(await seedIfEmpty(db)).toBe(true);
    const s = await summary(db);
    expect(s.dishes).toBe(collectSeedDishes().length);
    expect(s.activeDishes).toBe(0); // nothing is ADDED until you choose
    expect(s.bulkIngredients).toBeGreaterThan(10);
    expect(s.weeklyIngredients).toBeGreaterThan(10);
    const orphans = await db.getFirstAsync<{ n: number }>(
      'SELECT COUNT(*) AS n FROM ingredients i LEFT JOIN pantry p ON p.ingredient_id = i.id WHERE p.ingredient_id IS NULL',
    );
    expect(orphans?.n).toBe(0);
  });

  it('does nothing the second time', async () => {
    const db = await fresh();
    await seedIfEmpty(db);
    const before = await summary(db);
    expect(await seedIfEmpty(db)).toBe(false);
    expect(await summary(db)).toEqual(before);
  });

  it('flags whole legumes for soaking but not split dals', async () => {
    const db = await fresh();
    await seedIfEmpty(db);
    const dishes = await listDishes(db);
    const rajma = dishes.find((d) => d.name.startsWith('Rajma Chawal'));
    const chanaDal = dishes.find((d) => d.name === 'Chana Dal + Rice');
    expect(rajma?.soak).toBe(true);
    expect(rajma?.soakNote).toBe('Soak rajma overnight');
    expect(chanaDal?.soak).toBe(false);
  });

  it('matches kitchen names to dish ingredients (Wheat Flour (Atta) = atta)', async () => {
    const db = await fresh();
    await seedIfEmpty(db);
    const atta = (await listIngredients(db)).filter((i) => i.key === 'atta');
    expect(atta).toHaveLength(1);
    expect(atta[0].name).toBe('Wheat Flour (Atta)');
    expect(atta[0].buyMode).toBe('bulk');
  });

  it('carries over onboarding choices, cook and protein target', async () => {
    const db = await fresh();
    await seedIfEmpty(db, {
      prefs: { menu: { breakfast: ['Masala Oats'], lunch: ['Chole + Rice'], snacks: [], dinner: [] }, pantry: { Salt: false, Rice: true } },
      settings: { cookName: 'Test Cook', cookNum: '910000000000', protein: 90, lang: 'hinglish' },
    });
    const active = await listDishes(db, { activeOnly: true });
    expect(active.map((d) => d.name).sort()).toEqual(['Chole + Rice', 'Masala Oats']);
    const ings = await listIngredients(db);
    expect(ings.find((i) => i.key === 'salt')?.level).toBe('out');
    expect(ings.find((i) => i.key === 'rice')?.level).toBe('ok');
    expect(ings.find((i) => i.key === 'tomato')?.level).toBeNull();
    expect(await getCook(db)).toEqual({ name: 'Test Cook', phone: '910000000000', language: 'hinglish' });
    expect((await getSettings(db)).proteinTargetG).toBe(90);
  });
});

describe('migration v3', () => {
  async function seededAtV2() {
    const db = openTestDb();
    await db.execAsync('PRAGMA foreign_keys = ON;');
    for (const [i, sql] of MIGRATIONS.slice(0, 2).entries()) {
      await db.execAsync(sql);
      await db.execAsync(`PRAGMA user_version = ${i + 1}`);
    }
    await seedIfEmpty(db);
    // Simulate a v2-era database where every dish was in rotation.
    await db.execAsync('UPDATE dishes SET active = 1');
    return db;
  }

  it('keeps fish dishes and the three snacks on the menu card but out of rotation', async () => {
    const db = await seededAtV2();
    const before = (await listDishes(db)).length;
    await migrate(db);
    const dishes = await listDishes(db);
    expect(dishes).toHaveLength(before);
    for (const name of ['Fish Curry + Rice', 'Machha Besara + Rice', 'Macha Jhola + Rice', 'Samosa (2)', 'Aloo Tikki', 'Mysore Bonda']) {
      expect(dishes.find((d) => d.name === name)?.active).toBe(false);
    }
    // v4 then resets every dish to "not added".
    expect(dishes.every((d) => !d.active)).toBe(true);
  });

  it("clears and blocks Rajma Chawal's first photo", async () => {
    const db = await seededAtV2();
    await db.runAsync("UPDATE dishes SET photo_id = 'bad1', photo_url = 'u', photo_thumb_url = 't', photo_author = 'a', photo_author_url = 'au', photo_page_url = 'p' WHERE name LIKE 'Rajma Chawal%'");
    await migrate(db);
    const rajma = (await listDishes(db)).find((d) => d.name.startsWith('Rajma Chawal'));
    expect(rajma?.photo).toBeNull();
    const todo = await dishesNeedingPhoto(db, 200);
    expect(todo.find((d) => d.name.startsWith('Rajma Chawal'))?.rejected).toEqual(['bad1']);
  });

  it('rejectDishPhoto remembers each rejected photo', async () => {
    const db = await seededAtV2();
    await migrate(db);
    const id = (await listDishes(db))[0].id;
    for (const pid of ['x1', 'x2']) {
      await db.runAsync("UPDATE dishes SET photo_id = ?, photo_url = 'u', photo_thumb_url = 't', photo_author = 'a', photo_author_url = 'au', photo_page_url = 'p' WHERE id = ?", pid, id);
      await rejectDishPhoto(db, id);
    }
    expect((await dishesNeedingPhoto(db, 500)).find((d) => d.id === id)?.rejected).toEqual(['x1', 'x2']);
  });
});

/** Dishes other than the ones v8 and v10 to v14 add, which have their own tests. */
const others = async (db: ReturnType<typeof openTestDb>) => (await listDishes(db)).filter((d) => !/^(Idli \+ Chutney|Bhindi Masala \+ 3|Bhindi Bhujiya|Egg Curry Masala|Mix Veg Sabzi|Toor Dal \+ Rice|Aloo Gobi Curry)/.test(d.name));

describe('migration v5', () => {
  it('hides paratha and dalma on an existing database, keeping the rows and everything else', async () => {
    const db = openTestDb();
    await db.execAsync('PRAGMA foreign_keys = ON;');
    for (const sql of MIGRATIONS.slice(0, 4)) await db.execAsync(sql);
    await db.execAsync('PRAGMA user_version = 4');
    for (const name of ['Aloo Paratha + curd', 'Dalma + Rice', 'Dal Makhani + Rice']) {
      await db.runAsync('INSERT INTO dishes (name, slots, active) VALUES (?, 4, 1)', name);
    }
    await migrate(db);
    expect((await others(db)).map((d) => [d.name, d.active])).toEqual([['Dal Makhani + Rice', true]]);
    const rows = await db.getAllAsync<{ name: string; active: number }>('SELECT name, active FROM dishes WHERE active = 0 AND name NOT LIKE \'Idli%\' AND name NOT LIKE \'Bhindi%\' AND name NOT LIKE \'Egg Curry Masala%\' AND name NOT LIKE \'Mix Veg Sabzi%\' AND name NOT LIKE \'Toor Dal%\' AND name NOT LIKE \'Aloo Gobi Curry%\'');
    expect(rows).toHaveLength(2);
    expect((await dishesNeedingPhoto(db, 10)).map((d) => d.name).filter((n) => !/^(Idli|Bhindi|Egg Curry Masala|Mix Veg Sabzi|Toor Dal \+ Rice|Aloo Gobi Curry)/.test(n))).toEqual(['Dal Makhani + Rice']);
  });

  it('v6 does the same for poha on a phone already at v5', async () => {
    const db = openTestDb();
    for (const sql of MIGRATIONS.slice(0, 5)) await db.execAsync(sql);
    await db.execAsync('PRAGMA user_version = 5');
    for (const name of ['Poha with peanuts', 'Chuda (Poha) + curd', 'Vegetable Upma']) await db.runAsync('INSERT INTO dishes (name, slots, active) VALUES (?, 1, 1)', name);
    expect(await migrate(db)).toBe(MIGRATIONS.length);
    expect((await others(db)).map((d) => d.name)).toEqual(['Vegetable Upma']);
    expect(await db.getAllAsync('SELECT id FROM dishes WHERE active = 1')).toHaveLength(1);
  });

  it('v7 does the same for curd rice only, on a phone already at v6', async () => {
    const db = openTestDb();
    for (const sql of MIGRATIONS.slice(0, 6)) await db.execAsync(sql);
    await db.execAsync('PRAGMA user_version = 6');
    const keep = ['Besan Chilla + curd', 'Kadhi + Rice', 'Moong Dal Khichdi + curd'];
    for (const name of [...keep, 'Curd Rice']) await db.runAsync('INSERT INTO dishes (name, slots, active) VALUES (?, 2, 1)', name);
    expect(await migrate(db)).toBe(MIGRATIONS.length);
    expect((await others(db)).map((d) => [d.name, d.active])).toEqual(keep.map((n) => [n, true]));
    expect(await db.getAllAsync("SELECT id FROM dishes WHERE active = 1 AND name NOT LIKE 'Bhindi%' AND name NOT LIKE 'Egg Curry Masala%' AND name NOT LIKE 'Mix Veg Sabzi%' AND name NOT LIKE 'Toor Dal%' AND name NOT LIKE 'Aloo Gobi Curry%'")).toHaveLength(3);
  });

  it.each([1, 0])('v8 gives Idli + Chutney the chilla\'s place on an existing phone (added = %s)', async (added) => {
    const db = openTestDb();
    await db.execAsync('PRAGMA foreign_keys = ON;');
    for (const sql of MIGRATIONS.slice(0, 7)) await db.execAsync(sql);
    await db.execAsync('PRAGMA user_version = 7');
    await db.runAsync("INSERT INTO ingredients (key, name, buy_mode) VALUES ('idli batter', 'Idli Batter', 'weekly'), ('coconut', 'Coconut', 'weekly')");
    await db.runAsync("INSERT INTO dishes (name, slots, active) VALUES ('Moong Dal Chilla (2)', 1, ?), ('Besan Chilla', 1, 1)", added);
    await migrate(db);
    expect((await listDishes(db)).filter((d) => !/^(Bhindi|Egg Curry Masala|Mix Veg Sabzi|Toor Dal \+ Rice|Aloo Gobi Curry)/.test(d.name)).map((d) => [d.name, d.active, d.proteinG])).toEqual([['Besan Chilla', true, 0], ['Idli + Chutney (8)', added === 1, 18]]);
    expect(await db.getAllAsync("SELECT * FROM dish_ingredients di JOIN dishes d ON d.id = di.dish_id WHERE d.name LIKE 'Idli%'")).toHaveLength(2);
  });

  it('v8 leaves a new database empty for the seed, which adds Idli + Chutney once', async () => {
    const db = await fresh();
    expect(await listDishes(db)).toHaveLength(0);
    expect(await seedIfEmpty(db)).toBe(true);
    expect((await listDishes(db)).filter((d) => d.name === 'Idli + Chutney (8)')).toHaveLength(1);
  });

  it('v9 makes both idli plates 8, keeping ADDED, video and photo', async () => {
    const db = openTestDb();
    for (const sql of MIGRATIONS.slice(0, 8)) await db.execAsync(sql);
    await db.execAsync('PRAGMA user_version = 8');
    await db.runAsync("INSERT INTO dishes (name, slots, active, protein_g, youtube_url, photo_id) VALUES ('Idli + Chutney (3)', 1, 1, 8, 'https://youtu.be/aaaaaaaaaaa', 'p1'), ('Idli + Sambar (3)', 1, 0, 10, NULL, NULL)");
    await migrate(db);
    expect(await db.getAllAsync('SELECT name, active, protein_g, youtube_url, photo_id FROM dishes WHERE name LIKE \'Idli%\' ORDER BY name')).toEqual([
      { name: 'Idli + Chutney (8)', active: 1, protein_g: 18, youtube_url: 'https://youtu.be/aaaaaaaaaaa', photo_id: 'p1' },
      { name: 'Idli + Sambar (8)', active: 0, protein_g: 20, youtube_url: null, photo_id: null },
    ]);
  });

  it.each([[1, true], [0, false]])('v10 adds Bhindi Masala, ADDED only beside other ADDED lunches (%s), and hides Bedmi Puri', async (lunchAdded, expected) => {
    const db = openTestDb();
    for (const sql of MIGRATIONS.slice(0, 9)) await db.execAsync(sql);
    await db.execAsync('PRAGMA user_version = 9');
    await db.runAsync("INSERT INTO dishes (name, slots, active) VALUES ('Bedmi Puri + Aloo Sabzi', 1, 1), ('Chole + Rice', 2, ?), ('Upma', 1, 1)", lunchAdded);
    await migrate(db);
    const all = (await listDishes(db)).filter((d) => !/^(Egg Curry Masala|Mix Veg Sabzi|Toor Dal \+ Rice|Aloo Gobi Curry)/.test(d.name));
    expect(all.map((d) => d.name)).toEqual(['Bhindi Bhujiya + 2 Roti', 'Bhindi Masala + 3 Roti', 'Chole + Rice', 'Upma']);
    expect(all[0]).toMatchObject({ active: false, slots: ['lunch', 'dinner'] }); // no dinner is ADDED
    expect(all[1]).toMatchObject({ active: expected, slots: ['lunch'], veg: true, proteinG: 12 });
    expect(await db.getAllAsync("SELECT id FROM dishes WHERE name LIKE 'Bedmi%' AND active = 0")).toHaveLength(1);
  });

  it('v10 adds Bhindi Bhujiya as ADDED when lunches and dinners both are', async () => {
    const db = openTestDb();
    for (const sql of MIGRATIONS.slice(0, 9)) await db.execAsync(sql);
    await db.execAsync('PRAGMA user_version = 9');
    await db.runAsync("INSERT INTO dishes (name, slots, active) VALUES ('Chole + Rice', 2, 1), ('Uttapam', 4, 1)");
    await migrate(db);
    expect((await listDishes(db)).find((d) => d.name.startsWith('Bhindi Bhujiya'))).toMatchObject({ active: true, proteinG: 9 });
  });

  it.each([[1, true], [0, false]])('v11 adds Egg Curry Masala on a phone at v10, ADDED only beside other lunches and dinners (%s)', async (added, expected) => {
    const db = openTestDb();
    for (const sql of MIGRATIONS.slice(0, 10)) await db.execAsync(sql);
    await db.execAsync('PRAGMA user_version = 10');
    await db.runAsync("INSERT INTO ingredients (key, name, buy_mode) VALUES ('eggs', 'Eggs', 'weekly'), ('rice', 'Rice', 'bulk')");
    await db.runAsync("INSERT INTO dishes (name, slots, active) VALUES ('Chole + Rice', 2, 1), ('Uttapam', 4, ?)", added);
    await migrate(db);
    expect((await listDishes(db)).find((d) => d.name.startsWith('Egg Curry Masala'))).toMatchObject({ active: expected, slots: ['lunch', 'dinner'], veg: false, proteinG: 24 });
    expect(await db.getAllAsync("SELECT * FROM dish_ingredients di JOIN dishes d ON d.id = di.dish_id WHERE d.name LIKE 'Egg%'")).toHaveLength(2);
    await migrate(db);
    expect((await listDishes(db)).filter((d) => d.name.startsWith('Egg Curry Masala'))).toHaveLength(1);
  });

  it.each([[1, true], [0, false]])('v12 renames Uttapam, keeping what was attached, and adds Mix Veg Sabzi (%s)', async (added, expected) => {
    const db = openTestDb();
    for (const sql of MIGRATIONS.slice(0, 11)) await db.execAsync(sql);
    await db.execAsync('PRAGMA user_version = 11');
    await db.runAsync("INSERT INTO ingredients (key, name, buy_mode) VALUES ('coconut', 'Coconut', 'weekly'), ('atta', 'Atta', 'bulk')");
    await db.runAsync("INSERT INTO dishes (name, slots, active, youtube_url) VALUES ('Chole + Rice', 2, ?, NULL), ('Uttapam', 4, 1, 'https://youtu.be/aaaaaaaaaaa')", added);
    await migrate(db);
    const all = (await listDishes(db)).filter((d) => !/^(Toor Dal|Aloo Gobi Curry)/.test(d.name));
    expect(all.map((d) => d.name)).toEqual(['Chole + Rice', 'Mix Veg Sabzi + 3 Roti', 'Uttapam + Chutney']);
    expect(all[1]).toMatchObject({ active: expected, slots: ['lunch'], veg: true, proteinG: 15 });
    expect(all[2]).toMatchObject({ active: true, slots: ['dinner'], youtubeUrl: 'https://youtu.be/aaaaaaaaaaa' });
    expect(await db.getAllAsync('SELECT * FROM dish_ingredients')).toHaveLength(2);
  });

  it.each([[1, true], [0, false]])('v13 adds Toor Dal + Rice on a phone at v12, once, ADDED only beside other lunches and dinners (%s)', async (added, expected) => {
    const db = openTestDb();
    for (const sql of MIGRATIONS.slice(0, 12)) await db.execAsync(sql);
    await db.execAsync('PRAGMA user_version = 12');
    await db.runAsync("INSERT INTO ingredients (key, name, buy_mode) VALUES ('toor dal', 'Toor Dal', 'bulk'), ('rice', 'Rice', 'bulk')");
    await db.runAsync("INSERT INTO dishes (name, slots, active) VALUES ('Chana Dal + Rice', 2, 1), ('Uttapam + Chutney', 4, ?)", added);
    await migrate(db);
    await migrate(db);
    const toor = (await listDishes(db)).filter((d) => d.name === 'Toor Dal + Rice');
    expect(toor).toHaveLength(1);
    expect(toor[0]).toMatchObject({ active: expected, slots: ['lunch', 'dinner'], veg: true, proteinG: 14, soak: false });
    expect(await db.getAllAsync("SELECT * FROM dish_ingredients di JOIN dishes d ON d.id = di.dish_id WHERE d.name = 'Toor Dal + Rice'")).toHaveLength(2);
  });

  it('v14 adds Aloo Gobi Curry and hides Mix Veg + Dal, leaving the other mix veg dishes', async () => {
    const db = openTestDb();
    for (const sql of MIGRATIONS.slice(0, 13)) await db.execAsync(sql);
    await db.execAsync('PRAGMA user_version = 13');
    await db.runAsync("INSERT INTO dishes (name, slots, active) VALUES ('Mix Veg + Dal + Roti', 4, 1), ('Mix Veg + 2 Roti', 4, 1), ('Mix Veg Sabzi + 3 Roti', 2, 1)");
    await migrate(db);
    expect((await listDishes(db)).map((d) => [d.name, d.active])).toEqual([['Aloo Gobi Curry + Rice', true], ['Mix Veg + 2 Roti', true], ['Mix Veg Sabzi + 3 Roti', true]]);
    expect(await db.getAllAsync("SELECT id FROM dishes WHERE name = 'Mix Veg + Dal + Roti' AND active = 0")).toHaveLength(1);
  });

  it('v10 does not add it to an empty database, or twice', async () => {
    const db = await fresh();
    expect(await listDishes(db)).toHaveLength(0);
    await seedIfEmpty(db);
    expect((await listDishes(db)).filter((d) => d.name === 'Bhindi Masala + 3 Roti')).toHaveLength(1);
  });

  it('never seeds them on a new database', () => {
    expect(collectSeedDishes().some((d) => isRemovedDish(d.name))).toBe(false);
  });
});

describe('repo round-trips', () => {
  it('reads default settings and saves a patch', async () => {
    const db = await fresh();
    expect(await getSettings(db)).toEqual({ proteinTargetG: 60, cookDays: [1, 2, 3, 4, 5, 6], cooldownDays: 7, servingsDefault: 1 });
    await updateSettings(db, { cookDays: [6, 1, 3], proteinTargetG: 120 });
    expect(await getSettings(db)).toMatchObject({ cookDays: [1, 3, 6], proteinTargetG: 120, cooldownDays: 7 });
  });

  it('saves the cook', async () => {
    const db = await fresh();
    await saveCook(db, { name: 'Cook', phone: '911111111111', language: 'hindi' });
    expect(await getCook(db)).toEqual({ name: 'Cook', phone: '911111111111', language: 'hindi' });
  });

  it('converts slot bitmasks both ways', () => {
    expect(slotsFromBits(5)).toEqual(['breakfast', 'dinner']);
    expect(bitsFromSlots(['lunch', 'dinner'])).toBe(6);
    expect(slotsFromBits(8)).toEqual([]); // snacks bit is stored but not planned
  });
});
