# agent-box

Setup for the agent VM in the homelab: Claude Code, OpenMausBot and T3 Code on Ubuntu 24.04, reachable only over Tailscale.

The VM is defined in the homelab repo (`infrastructure/vms/vm.yaml`). On first boot cloud-init clones this repo to `/opt/agent-box` and runs `setup.sh` as root.

## After the first boot (once, by hand)

```sh
# 0. Get in before Tailscale works, and wait for setup.sh to finish
virtctl console agent-box -n agent-box     # log in as agent via SSH key, or watch boot
cloud-init status --wait

# 1. Tailscale. In the admin console: disable key expiry for agent-box, tag it tag:agent,
#    and turn on HTTPS certificates (DNS page).
sudo tailscale up
# From now on: ssh agent@agent-box

# 2. Claude Code with your subscription
claude

# 3. GitHub, with a fine-grained token limited to the repos agents may touch
gh auth login

# 4. OpenMausBot as a service on the tailnet; account login enables iPhone push for approvals
openmausbot setup
openmausbot account login
openmausbot service install --tailscale
openmausbot pair              # paste the link in the app: + -> Connect to another computer
openmausbot pair --phone      # scan with the phone (Tailscale app on the phone)

# 5. T3 Code as a background service, listening on Tailscale addresses
t3 up --lan
t3 service install
t3 pair
```

Work skills and your global CLAUDE.md are not in this repo (it is public). Copy them from the Mac:

```sh
scp ~/.claude/CLAUDE.md agent@agent-box:~/.claude/
scp -r ~/.claude/skills/<skill> agent@agent-box:~/.claude/skills/
```

## Update

```sh
sudo git -C /opt/agent-box pull && sudo bash /opt/agent-box/setup.sh
```

## Troubleshooting

- Bot browser fails with `No usable sandbox!`: Ubuntu 24.04 AppArmor blocks Chrome's sandbox. Follow
  [OpenMausBot: Ubuntu 24.04 browser sandbox](https://github.com/milind-soni/OpenMausBot/blob/main/docs/deploy-vps.md#ubuntu-2404-browser-sandbox).
