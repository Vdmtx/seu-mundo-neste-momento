import test from 'node:test';
import assert from 'node:assert/strict';
import {parseIssPhotos} from './iss-photos.mjs';
test('NASA thumbnails, capture date and coordinates; reject fabricated or mismatched IDs',()=>{
const row='<tr><td><img src="/DatabaseImages/thumb/ISS075/ISS075-E-281305.jpg"></td><td><img alt="World map with latitude -34.4 and longitude -72.5 marked"></td><td>ISS075-E-281305</td><td>20261201</td></tr>';
const results=parseIssPhotos(row+row+row.replace('20261201','20260231')+row.replace('/ISS075/','/ISS074/'));
assert.equal(results.length,1);assert.equal(results[0].date,'2026-12-01');assert.equal(results[0].lat,-34.4);assert.match(results[0].thumbnail,/^https:\/\/eol\.jsc\.nasa\.gov\/DatabaseImages\/thumb\//);
});
