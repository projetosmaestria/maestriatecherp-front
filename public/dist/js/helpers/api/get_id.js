async function api_get_id(endpoint, id) {
    // const response = await fetch(api_url + endpoint + id, {
    //     method: "get",
    //     headers: headers
    // });
    const response = await fetch('/api/request', {
      method: "post",
      body: JSON.stringify({
          method: 'get',
          url: endpoint+ id
      })
  });

    if (response.ok) {
        let json = await response.json();
        return json;
    } else {
        return `HTTP error: ${response.status}`;
    }
}

export { api_get_id };