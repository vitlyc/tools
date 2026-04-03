#!/usr/bin/env node

const { log } = require('console');
const https = require('https');
const process = require('process');

const url = 'cleaner.dadata.ru';
const path = '/api/v1/clean/address';
const token = '736c2e379ea5b6682631c3cd3beaff4ad13cfaa4';
const secret = 'f35ccb0e6ec0c2df05ce9fc8e08edc80fd10c967';

if (process.argv.length !== 3) {
    console.error('Usage: node egrn-number.js');
    process.exit(1);
}

const query = process.argv[2].trim();

const postData = JSON.stringify([query]);

const options = {
    hostname: url,
    port: 443,
    path: path,
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Authorization': `Token ${token}`,
        'X-Secret': secret,
        'Content-Length': Buffer.byteLength(postData)
    }
};

const req = https.request(options, (res) => {
    let data = '';

    res.on('data', (chunk) => {
        data += chunk;
    });

    res.on('end', () => {
        try {
            const result = JSON.parse(data);
            console.log(result);

            // if (result.length > 0) {
            //     const item = result[0];
            //     console.log(`"result": "${item.result}",`);
            //     console.log(`"flat_cadnum": "${item.flat_cadnum || ''}",`);
            //     console.log(`"flat_area": "${item.flat_area || ''}",`);
            //     console.log(`"oktmo": "${item.oktmo || ''}"`);
            // } else {
            //     console.log('No results found');
            // }
        } catch (error) {
            console.error('JSON parse error:', error.message);
        }
    });
});

req.on('error', (error) => {
    console.error('Request error:', error.message);
});

req.write(postData);
req.end();

