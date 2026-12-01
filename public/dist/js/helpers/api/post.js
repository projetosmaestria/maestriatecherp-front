import { showSpinner, hideSpinner } from "../form.js";

async function api_post(endpoint, body, is_blob = false) {
    if(is_blob) {
        delete headers["Content-Type"];
    }
    try {
        showSpinner();
        const response = await fetch(api_url + endpoint, {
            method: "post",
            headers: headers,
            body: body
        });
        
        if (response.ok) {
            let json = await response.json();
            return json;
        } else {
            // Tenta extrair a mensagem de erro do corpo da resposta da API
            let errorMessage = `HTTP error: ${response.status}`;
            let errorBody = null;
            try {
                errorBody = await response.json();
                if (errorBody && errorBody.message) {
                    errorMessage = errorBody.message;
                } else if (errorBody && errorBody.error) {
                    errorMessage = errorBody.error;
                }
            } catch (e) {
                // Mantém a mensagem padrão se não conseguir parsear o JSON
            }
            const err = new Error(errorMessage);
            err.status = response.status;
            err.response = errorBody;
            throw err;
        }
    } catch (err) {
        console.log(err)
        throw err
        //console.error(err);
    } finally {
        hideSpinner();
    }
}

export { api_post };