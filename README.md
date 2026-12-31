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
    SMF --> PCF --> BSF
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
| BSF | Records which PCF handles each session |
| MongoDB | Subscriber database, on a persistent volume |
| UERANSIM | Simulated gNB and phone (UE) |

## Roadmap

- [x] MongoDB with a persistent volume
- [x] NRF and the control-plane functions
- [x] AMF, SMF and UPF
- [x] UERANSIM gNB and UE: registration, PDU session, `ping` to the Internet
- [ ] Monitoring with Prometheus and Grafana
- [ ] Helm chart
- [ ] GitOps deployment with Argo CD
- [ ] CI: manifest validation with GitHub Actions

## Environment

- Kubernetes: k3s on an Ubuntu virtual machine
- Short experiments: Killercoda playground

## Running on Killercoda

A Killercoda playground lasts about one hour, so everything below has to be
done again in each new session. Run the commands one at a time.

### 1. Enable SCTP in Cilium

The playground uses Cilium as its network plugin. Cilium drops SCTP packets
unless SCTP support is turned on, and the N2 interface between the gNB and
the AMF runs over SCTP. Without this step, the gNB stays on
`Trying to establish SCTP connection...` and then times out, while every
other link of the core works.

```bash
kubectl -n kube-system patch configmap cilium-config --type merge -p '{"data":{"enable-sctp":"true"}}'
kubectl -n kube-system rollout restart ds/cilium
kubectl -n kube-system rollout status ds/cilium
```

Do this before deploying the core: pods created earlier keep the old setting
until they are restarted.

### 2. Deploy the core, the gNB and the UE

```bash
git clone https://github.com/tyma22-cmd/open5gs-kubernetes.git
cd open5gs-kubernetes
kubectl apply -f k8s/mongodb.yaml
kubectl wait -n open5gs --for=condition=Available deploy/mongodb --timeout=180s
kubectl apply -f k8s/
kubectl wait -n open5gs --for=condition=Available deploy --all --timeout=300s
```

### 3. Add the test subscriber

```bash
kubectl exec -n open5gs deploy/mongodb -- mongosh open5gs --quiet --eval "$(cat scripts/add-subscriber.js)"
```

### 4. Restart the gNB, then the UE

The gNB may start before the AMF is ready, and it does not retry after a
timeout. The UE looks up the gNB address only once, at startup. So restart
the gNB once the core is up, then the UE once the gNB is up:

```bash
kubectl rollout restart -n open5gs deploy/gnb
kubectl rollout status -n open5gs deploy/gnb
kubectl logs -n open5gs deploy/gnb
```

Expected: `NG Setup procedure is successful`.

```bash
kubectl rollout restart -n open5gs deploy/ue
kubectl rollout status -n open5gs deploy/ue
kubectl logs -n open5gs deploy/ue
```

Expected: `Initial Registration is successful`, then
`TUN interface[uesimtun0, ...] is up`.

### 5. Reach the Internet from the UE

```bash
kubectl exec -n open5gs deploy/ue -- ping -I uesimtun0 -c 4 8.8.8.8
```

`-I uesimtun0` sends the ping through the UE's data session (gNB, UPF, then
the Internet) instead of the pod's normal network.

## Troubleshooting notes

| Symptom | Cause | Fix |
|---|---|---|
| gNB: `SCTP could not connect: Connection timed out` | Cilium drops SCTP by default | step 1 |
| UE: `Signal lost for cell`, `no cells in coverage` | the gNB pod changed, the UE kept the old address | restart the UE after the gNB |
| AMF: `NF EndPoint(fqdn) setup [...:0]`, then `Connection timer expired` | each NF advertises its Service name without a port, so the other NFs call port 80 | each Service also maps port 80 to 7777 |
| PCF: `No [nbsf-management:PCF]`, the PDU session never completes | the PCF of Open5GS needs a BSF | `k8s/bsf.yaml` |
| UE stops retrying after 5 failures | normal 5G back-off timer (T3502, about 12 minutes) | restart the UE |

## Author

Maty Ngom, telecommunications and networks engineering student.
