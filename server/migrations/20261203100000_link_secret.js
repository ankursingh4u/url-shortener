async function up(knex) {
  const hasSecret = await knex.schema.hasColumn("links", "secret");
  if (!hasSecret) {
    await knex.schema.alterTable("links", table => {
      table.string("secret");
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
