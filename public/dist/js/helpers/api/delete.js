async function api_delete(endpoint, id) {
    try {
        // const response = await fetch(api_url + endpoint + id, {
        //     method: "delete",
        //     headers: headers
        // });
        const response = await fetch('/api/request', {
          method: "post",
          body: JSON.stringify({
              method: 'delete',
              url: endpoint + id
          })
      });

        if (response.ok) {
            let json = await response.json();
            return json;
        } else {
            return `HTTP error: ${response.status}`;
        }
    } catch (err) {
        console.error(err);
    }
}

export { api_delete };