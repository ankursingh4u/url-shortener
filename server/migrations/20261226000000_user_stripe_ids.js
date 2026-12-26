async function up(knex) {
  const hasCustomerId = await knex.schema.hasColumn("users", "stripe_customer_id");
  if (!hasCustomerId) {
    await knex.schema.alterTable("users", table => {
      table.string("stripe_customer_id").nullable();
      table.string("stripe_subscription_id").nullable();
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
