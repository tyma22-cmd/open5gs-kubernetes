// Adds the test subscriber to the Open5GS database.
// K and OPc are the public test values of UERANSIM: never put real SIM keys here.
// updateOne with upsert: running the script twice changes nothing (idempotent).
db.subscribers.updateOne(
  { imsi: "999700000000001" },
  {
    $set: {
      imsi: "999700000000001",
      security: {
        k: "465B5CE8B199B49FAA5F0A2EE238A6BC",
        opc: "E8ED289DEBA952E4283B54E88E6183CA",
        op: null,
        amf: "8000",
        sqn: NumberLong(1)
      },
      ambr: {
        downlink: { value: 1, unit: 3 },   // unit 3 = Gbit/s
        uplink: { value: 1, unit: 3 }
      },
      slice: [
        {
          sst: 1,
          default_indicator: true,
          session: [
            {
              name: "internet",
              type: 1,                     // 1 = IPv4
              qos: {
                index: 9,                  // 5QI 9: best effort
                arp: {
                  priority_level: 8,
                  pre_emption_capability: 1,
                  pre_emption_vulnerability: 1
                }
              },
              ambr: {
                downlink: { value: 1, unit: 3 },
                uplink: { value: 1, unit: 3 }
              },
              pcc_rule: []
            }
          ]
        }
      ],
      msisdn: [],
      access_restriction_data: 32,
      subscriber_status: 0,
      network_access_mode: 0,
      subscribed_rau_tau_timer: 12
    }
  },
  { upsert: true }
);
print("Subscribers: " + db.subscribers.countDocuments());
