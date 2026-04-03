var url = "https://cleaner.dadata.ru/api/v1/clean/address";
var token = "736c2e379ea5b6682631c3cd3beaff4ad13cfaa4";
var secret = "f35ccb0e6ec0c2df05ce9fc8e08edc80fd10c967";
var query = "москва сухонская 11 89";

var options = {
    method: "POST",
    mode: "cors",
    headers: {
        "Content-Type": "application/json",
        "Authorization": "Token " + token,
        "X-Secret": secret
    },
    body: JSON.stringify([query])
}

fetch(url, options)
    .then(response => response.text())
    .then(result => console.log(result))
    .catch(error => console.log("error", error));

