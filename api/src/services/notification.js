async function notifierCommandePrete(commande, client) {
  console.log(`[notification] ${client.email} : votre commande ${commande.numero} est prête.`);
  return { envoye: true };
}

module.exports = { notifierCommandePrete };
