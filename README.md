# open5gs-kubernetes

A 5G Standalone core network (Open5GS) and a simulated radio access network
(UERANSIM), deployed on Kubernetes.

**Status: work in progress.** The roadmap below shows what works today.

## Goal

Run a complete 5G SA network on Kubernetes, from the subscriber database to a
simulated phone that registers, opens a data session and reaches the Internet.
Then make it observable and deploy it the way production platforms are deployed:
with Helm and GitOps.

## Architecture

```mermaid
flowchart LR
    UE["UE (UERANSIM)"] -- radio, simulated --> GNB["gNB (UERANSIM)"]
    GNB -- "N2 (NGAP over SCTP)" --> AMF
    GNB -- "N3 (GTP-U)" --> UPF
    AMF --> SMF
    SMF -- "N4 (PFCP)" --> UPF
    AMF --> AUSF --> UDM --> UDR
    SMF --> PCF
    UDR --> DB[(MongoDB)]
    NRF[NRF: service registry]
    UPF -- N6 --> NET((Internet))
```

| Component | Role |
|---|---|
| NRF | Registry: each network function registers and finds the others |
| AMF | Registration and mobility of the phones |
| SMF / UPF | Data sessions: the SMF decides, the UPF forwards the packets |
| AUSF / UDM / UDR | Authentication and subscriber data |
| PCF | Policies and quality of service |
| MongoDB | Subscriber database, on a persistent volume |
| UERANSIM | Simulated gNB and phone (UE) |

## Roadmap

- [x] MongoDB with a persistent volume
- [ ] NRF and the control-plane functions
- [ ] AMF, SMF and UPF
- [ ] UERANSIM gNB and UE: registration, PDU session, `ping` to the Internet
- [ ] Monitoring with Prometheus and Grafana
- [ ] Helm chart
- [ ] GitOps deployment with Argo CD
- [ ] CI: manifest validation with GitHub Actions

## Environment

- Kubernetes: k3s on an Ubuntu virtual machine
- Short experiments: Killercoda playground

## Author

Maty Ngom, telecommunications and networks engineering student.
