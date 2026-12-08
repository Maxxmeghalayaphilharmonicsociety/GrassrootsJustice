// Simplify the district boundaries and tag each district with its Autonomous District Council.
import mapshaper from "mapshaper";

const council = {
  "West Garo Hills": "GHADC", "East Garo Hills": "GHADC", "South Garo Hills": "GHADC",
  "North Garo Hills": "GHADC", "South West Garo Hills": "GHADC",
  "East Khasi Hills": "KHADC", "West Khasi Hills": "KHADC", "South West Khasi Hills": "KHADC", "Ribhoi": "KHADC",
  "West Jaintia Hills": "JHADC", "East Jaintia Hills": "JHADC",
};

const expr = `name = dtname === 'Ribhoi' ? 'Ri-Bhoi' : dtname, council = (${JSON.stringify(council)})[dtname], lgd = Dist_LGD`;

await mapshaper.runCommands(
  `-i data/source/meghalaya-districts.geojson ` +
  `-each "${expr.replace(/"/g, '\\"')}" ` +
  `-filter-fields name,council,lgd ` +
  `-simplify 6% keep-shapes ` +
  `-o src/data/meghalaya.topo.json format=topojson quantization=1e5 force`
);
console.log("wrote src/data/meghalaya.topo.json");
