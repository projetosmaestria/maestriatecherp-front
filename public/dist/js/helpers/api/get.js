async function api_get(endpoint, params) {
      const response = await fetch(api_url + endpoint+'?' + new URLSearchParams(params), {
            method: "get",
            headers: headers
      });
      
      if (response.ok) {
            let json = await response.json();
            return json;
      } else {
            return `HTTP error: ${response.status}`;
      }
}

export { api_get };