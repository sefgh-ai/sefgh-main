// P7-02: fixture integrity only; Go runs the complete endpoint cases.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
const contract = JSON.parse(await readFile(new URL('../../contracts/github-search/cases.json', import.meta.url), 'utf8'));

test("case ids are unique", () => {
  const ids = contract.cases.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
});
test("the supported filters reach GitHub (R-017, R-318)", () => {
  assert.equal(contract.contract_version, 6);
  for (const name of ["license", "created", "pushed", "topic", "forks"]) {
    const sent = contract.cases.find((c) => c.expect_upstream_url && new URLSearchParams(c.request).get(name));
    assert.ok(sent, `no case sends ${name}`);
    assert.ok(decodeURIComponent(sent.expect_upstream_url).includes(` ${name}:`), `${sent.id}: ${name} is not in Go's query`);
  }
});

test("version 6 knows the Sort menu's names and has no open defect (R-015)", () => {
  const url = (sort) => contract.cases.find((c) => c.request === `q=react&sort=${sort}`).expect_upstream_url;
  assert.match(url("stars"), /&sort=stars&order=desc&/);
  assert.match(url("updated"), /&sort=updated&order=desc&/);
  assert.deepEqual(contract.cases.filter((c) => c.disposition !== "preserve").map((c) => c.id), []);
});

test("version 6 says when GitHub ran out of time", () => {
  for (const c of contract.cases.filter((c) => contract.responses[c.expect].status === 200)) {
    const partial = contract.upstream_responses[c.upstream].body.incomplete_results === true;
    assert.equal(contract.responses[c.expect].body.incomplete_results, partial, c.id);
  }
});

test("version 5 monthly/yearly windows use fixed UTC days (R-016)", () => {
  const periods = contract.cases.filter((c) => ["monthly", "yearly"].includes(new URLSearchParams(c.request).get("sort")));
  assert.equal(periods.length, 7);
  for (const c of periods) {
    const days = new URLSearchParams(c.request).get("sort") === "monthly" ? 30 : 365;
    const from = new Date(Date.parse(c.now) - days * 86400000).toISOString().replace(".000Z", "Z");
    assert.ok(decodeURIComponent(c.expect_upstream_url).includes(` created:>${from}`), c.id);
  }
  const byId = Object.fromEntries(periods.map((c) => [c.id, c]));
  assert.equal(byId["monthly-dst-offset"].expect_upstream_url, byId["monthly-same-instant-india"].expect_upstream_url);
});
