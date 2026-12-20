import { test, expect } from '@playwright/test';
import { createSearchDb, runSearch } from './helpers/search-db';
import { buildSitemap } from '../lib/sitemap';
import { CATALOG_PAGE_SIZE as size } from '../lib/taxonomy';

test('anonymous browsing covers each published listing once and exposes every directory page', async () => {
  test.setTimeout(150000);
  const db = await createSearchDb(['026_search_phase1.sql','027_search_phase2_ranking.sql','028_search_phase3_facets.sql']);
  try {
    await db.exec('DELETE FROM tool_categories; DELETE FROM tools;');
    await db.exec("INSERT INTO tools(id,slug,name,status) VALUES(gen_random_uuid(),'hidden','Hidden','draft')");
    for (const role of ['anon','authenticated']) {
      await expect(db.transaction(async tx => {
        await tx.exec('SET LOCAL ROLE ' + role);
        await tx.query('SELECT review_notes FROM tools');
      })).rejects.toThrow(/permission denied/);
    }
    let previous = 0;
    for (const count of [0,1,24,25,712]) {
      await db.query("INSERT INTO tools(id,slug,name) SELECT gen_random_uuid(),'tool-'||n,'Tool '||n FROM generate_series($1::int,$2::int) n", [previous+1,count]);
      previous = count;
      const slugs: string[] = [];
      for (let offset=0; offset<=count+size; offset+=size) {
        const rows = await runSearch(db,'',{limit:size,offset});
        expect(rows.length).toBe(Math.max(0,Math.min(size,count-offset)));
        if (!rows.length) break;
        expect(Number(rows[0].result_total)).toBe(count);
        slugs.push(...rows.map(row => row.slug));
        if (offset===0) expect(await runSearch(db,'',{limit:size,offset})).toEqual(rows);
      }
      expect(new Set(slugs)).toEqual(new Set(Array.from({length:count},(_,i)=>'tool-'+(i+1))));
      const entries = buildSitemap({baseUrl:'https://www.aionestop.shop',tools:slugs.map(slug=>({slug})),categories:[]});
      expect(entries.filter(e=>e.url.includes('/tools/page/'))).toHaveLength(Math.max(0,Math.ceil(count/size)-1));
    }
  } finally { await db.close(); }
});
