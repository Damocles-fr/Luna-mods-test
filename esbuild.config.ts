import { readFile, writeFile } from "fs/promises";

// Builds every plugin in ./plugins and writes dist/store.json
await import("luna/buildPlugins");

// Plugins listed in the store in this order (package names), any other plugin after them
const storeOrder: string[] = JSON.parse(await readFile("./package.json", "utf8")).storeOrder ?? [];
const fileOf = (name: string) => `${name.replace(/@/g, "").replace(/\//g, ".")}.mjs`;
const rank = (file: string) => {
	const index = storeOrder.map(fileOf).indexOf(file);
	return index === -1 ? storeOrder.length : index;
};

const store = JSON.parse(await readFile("./dist/store.json", "utf8"));
store.plugins = [...store.plugins].sort((a: string, b: string) => rank(a) - rank(b));
delete store.storeOrder;
await writeFile("./dist/store.json", JSON.stringify(store));
