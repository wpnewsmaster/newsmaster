async function run() {
    const res = await fetch("http://localhost:3000/api/simulator/free-license", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            email: "test@example.com",
            tier: "1mon",
            license_key: "WPMS-1MON-TEST123"
        })
    });
    console.log(res.status);
    console.log(await res.json());
}
run();
