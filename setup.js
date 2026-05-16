// Using native fetch in Node 18+
const fs = require('fs');

async function setup() {
  try {
    const registerData = {
      clientID: '9b2e06b2-fd88-4067-911c-16827445cd5b',
      clientSecret: 'mrYpvtRQAkkjKaAs'
    };

    const authResponse = await fetch('http://4.224.186.213/evaluation-service/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        "companyName": "Affordmed",
        "clientID": registerData.clientID,
        "clientSecret": registerData.clientSecret,
        "ownerName": "Rahul Durai",
        "ownerEmail": "rahuldurai2118@gmail.com",
        "rollNo": "22MIS0472",
        "email": "rahuldurai2118@gmail.com",
        "name": "Rahul Durai",
        "accessCode": "SfFuWg"
      })
    });

    const authData = await authResponse.json();
    console.log("Auth Response:", authData);

    const envContent = `CLIENT_ID=${registerData.clientID}\nCLIENT_SECRET=${registerData.clientSecret}\nACCESS_TOKEN=${authData.access_token}\n`;
    fs.writeFileSync('.env', envContent);
    console.log(".env file created successfully!");

  } catch (err) {
    console.error("Error:", err);
  }
}

setup();
