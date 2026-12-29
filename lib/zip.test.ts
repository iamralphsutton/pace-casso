import assert from "node:assert";
import { cleanZip, zipPlace } from "./zip";

assert.deepStrictEqual([" 11211 ", "11211-1234", "1121", "112111", "abcde", 11211, null].map(cleanZip), ["11211", "11211", null, null, null, null, null]);
const [lat, lng] = zipPlace("11211")!;
assert.ok(Math.abs(lat - 40.712) < 0.01 && Math.abs(lng + 73.953) < 0.01, "Williamsburg");
for (const zip of ["10001", "10280", "10463", "11101", "11375", "10301", "07030"]) assert.ok(zipPlace(zip), zip);
for (const zip of ["60614", "94110", "20009"]) assert.ok(zipPlace(zip), zip);
assert.deepStrictEqual([zipPlace("90210"), zipPlace(undefined), zipPlace("toString")], [null, null, null]);
console.log("zip ok");
