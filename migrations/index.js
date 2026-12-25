// Ordered migration registry.
// Add every future DB change as a new file (e.g. 003_xxx.js) implementing { id, name, mongo, postgres, mysql }
// and append it to this array so all 3 databases stay strictly in sync.
import * as m001 from "./001_initial_schema.js";
import * as m002 from "./002_seed_default_categories.js";
import * as m003 from "./003_update_store_info.js";
import * as m004 from "./004_set_proprietor_neeraj.js";
import * as m005 from "./005_category_defaults.js";
import * as m006 from "./006_category_extra_hsn.js";
import * as m007 from "./007_loose_unit_selling.js";

export const MIGRATIONS = [m001, m002, m003, m004, m005, m006, m007];
