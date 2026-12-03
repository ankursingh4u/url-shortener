async function up(knex) {
  const hasIsPremium = await knex.schema.hasColumn("users", "is_premium");
  if (!hasIsPremium) {
    await knex.schema.alterTable("users", table => {
      table.boolean("is_premium").notNullable().defaultTo(false);
    });
  }
}

async function down() {
  return null;
}

module.exports = {
  up,
  down
}
