import "dotenv/config";
import path from "path";
import { DataSource } from "typeorm";
import { getDatabaseUrl } from "./common/config/environment.config";

const srcPath = process.cwd();

const dataSource = new DataSource({
  type: "postgres",
  url: getDatabaseUrl(),
  synchronize: false,
  logging: false,
  entities: [path.join(srcPath, "src", "**", "*.entity.{ts,js}")],
  migrations: [path.join(srcPath, "src", "migrations", "*.{ts,js}")],
});

export default dataSource;
