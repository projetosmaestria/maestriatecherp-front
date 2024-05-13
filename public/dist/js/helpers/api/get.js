async function api_get(endpoint, params) {
      // const response = await fetch(api_url + endpoint+'?' + new URLSearchParams(params), {
      //       method: "get",
      //       headers: headers
      // });
      
      const response = await fetch('/api/request', {
            method: "post",
            body: JSON.stringify({
                method: 'get',
                url: endpoint+'?' + new URLSearchParams(params)
            })
      });
      
      if (response.ok) {
            let json = await response.json();
            return json;
      } else {
            return `HTTP error: ${response.status}`;
      }
}

export { api_get };