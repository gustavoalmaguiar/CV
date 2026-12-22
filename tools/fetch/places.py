import duckdb,json
c=duckdb.connect();c.execute("load httpfs;load spatial;set s3_region='us-west-2'");P="s3://overturemaps-us-west-2/release/2026-12-16.0/theme=places/type=place/*"
cols=[r[0] for r in c.execute(f"describe select * from read_parquet('{P}',hive_partitioning=1)").fetchall()];print(cols)
cat='categories.primary' if 'categories' in cols else 'basic_category' if 'basic_category' in cols else 'taxonomy.primary'
r=c.execute(f"select names.primary,{cat},st_x(geometry),st_y(geometry),confidence from read_parquet('{P}',hive_partitioning=1) where bbox.xmin between -27.40 and -27.02 and bbox.ymin between 38.62 and 38.82").fetchall()
import collections;print(len(r),collections.Counter(a[1] for a in r).most_common(14));json.dump(r,open('places.json','w'))
