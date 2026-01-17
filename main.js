const canvas = document.getElementById('world');
const ctx = canvas.getContext('2d');
const stats = {
    pop: document.getElementById('pop-count'),
    speed: document.getElementById('avg-speed'),
    sense: document.getElementById('avg-sense'),
    btn: document.getElementById('reset-btn')
};

let width, height;
let agents = [];
let food = [];
const FOOD_RATE = 0.1;
const MUTATION_RATE = 0.1;

class Vector {
    constructor(x, y) {
        this.x = x;
        this.y = y;
    }

    add(v) {
        this.x += v.x;
        this.y += v.y;
        return this;
    }

    sub(v) {
        this.x -= v.x;
        this.y -= v.y;
        return this;
    }

    mult(n) {
        this.x *= n;
        this.y *= n;
        return this;
    }

    mag() {
        return Math.sqrt(this.x * this.x + this.y * this.y);
    }

    normalize() {
        const m = this.mag();
        if (m !== 0) this.mult(1 / m);
        return this;
    }

    limit(max) {
        if (this.mag() > max) {
            this.normalize();
            this.mult(max);
        }
        return this;
    }

    static dist(v1, v2) {
        return Math.sqrt(Math.pow(v2.x - v1.x, 2) + Math.pow(v2.y - v1.y, 2));
    }

    copy() {
        return new Vector(this.x, this.y);
    }
}

class DNA {
    constructor(genes) {
        if (genes) {
            this.genes = genes;
        } else {
            this.genes = {
                maxSpeed: Math.random() * 4 + 1,
                senseRadius: Math.random() * 100 + 20
            };
        }
    }

    mutate() {
        const newGenes = { ...this.genes };
        if (Math.random() < MUTATION_RATE) {
            newGenes.maxSpeed += (Math.random() - 0.5); 
            newGenes.senseRadius += (Math.random() - 0.5) * 10;
        }
        return new DNA(newGenes);
    }
}

class Agent {
    constructor(x, y, dna) {
        this.pos = new Vector(x, y);
        this.vel = new Vector(Math.random() * 2 - 1, Math.random() * 2 - 1);
        this.acc = new Vector(0, 0);
        this.dna = dna || new DNA();
        this.health = 1;
        this.r = 6;
        this.maxForce = 0.5;
    }

    update() {
        this.vel.add(this.acc);
        this.vel.limit(this.dna.genes.maxSpeed);
        this.pos.add(this.vel);
        this.acc.mult(0);
        this.health -= 0.005 + (this.dna.genes.maxSpeed * 0.001); 
        this.edges();
    }

    applyForce(force) {
        this.acc.add(force);
    }

    behavior(items) {
        let closest = null;
        let record = Infinity;

        for (let i = 0; i < items.length; i++) {
            const d = Vector.dist(this.pos, items[i]);
            if (d < this.dna.genes.senseRadius && d < record) {
                record = d;
                closest = items[i];
            }
        }

        if (closest) {
            if (record < 5) {
                this.eat(closest, items);
            } else {
                const seekForce = this.seek(closest);
                this.applyForce(seekForce);
            }
        }
    }

    seek(target) {
        const desired = target.copy().sub(this.pos);
        desired.normalize();
        desired.mult(this.dna.genes.maxSpeed);
        const steer = desired.sub(this.vel);
        steer.limit(this.maxForce);
        return steer;
    }

    eat(item, list) {
        const index = list.indexOf(item);
        if (index > -1) {
            list.splice(index, 1);
            this.health += 0.4;
            if (this.health > 2) this.health = 2;
        }
    }

    reproduce() {
        if (Math.random() < 0.005 && this.health > 1.2) {
            this.health -= 0.5; 
            return new Agent(this.pos.x, this.pos.y, this.dna.mutate());
        }
        return null;
    }

    edges() {
        if (this.pos.x > width) this.pos.x = 0;
        else if (this.pos.x < 0) this.pos.x = width;
        if (this.pos.y > height) this.pos.y = 0;
        else if (this.pos.y < 0) this.pos.y = height;
    }

    draw() {
        const red = Math.min(255, this.dna.genes.maxSpeed * 40);
        const green = 255 - red;
        
        ctx.fillStyle = `rgba(${red}, ${green}, 50, ${this.health})`;
        ctx.beginPath();
        ctx.arc(this.pos.x, this.pos.y, this.r, 0, Math.PI * 2);
        ctx.fill();

        if (document.getElementById('reset-btn').matches(':hover')) {
            ctx.strokeStyle = `rgba(255, 255, 255, 0.1)`;
            ctx.beginPath();
            ctx.arc(this.pos.x, this.pos.y, this.dna.genes.senseRadius, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
}

function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width;
    canvas.height = height;
}

function init() {
    agents = [];
    food = [];
    for (let i = 0; i < 30; i++) {
        agents.push(new Agent(Math.random() * width, Math.random() * height));
    }
    for (let i = 0; i < 100; i++) {
        food.push(new Vector(Math.random() * width, Math.random() * height));
    }
}

function animate() {
    ctx.fillStyle = 'rgba(26, 26, 26, 0.3)';
    ctx.fillRect(0, 0, width, height);

    if (Math.random() < FOOD_RATE) {
        food.push(new Vector(Math.random() * width, Math.random() * height));
    }

    ctx.fillStyle = '#00ff88';
    for (const f of food) {
        ctx.beginPath();
        ctx.arc(f.x, f.y, 3, 0, Math.PI * 2);
        ctx.fill();
    }

    let totalSpeed = 0;
    let totalSense = 0;

    for (let i = agents.length - 1; i >= 0; i--) {
        const agent = agents[i];
        agent.behavior(food);
        agent.update();
        agent.draw();

        totalSpeed += agent.dna.genes.maxSpeed;
        totalSense += agent.dna.genes.senseRadius;

        const child = agent.reproduce();
        if (child) agents.push(child);

        if (agent.health <= 0) {
            agents.splice(i, 1);
            food.push(new Vector(agent.pos.x, agent.pos.y));
        }
    }

    updateStats(totalSpeed, totalSense);
    requestAnimationFrame(animate);
}

function updateStats(totalSpeed, totalSense) {
    if (agents.length > 0) {
        stats.pop.innerText = agents.length;
        stats.speed.innerText = (totalSpeed / agents.length).toFixed(2);
        stats.sense.innerText = (totalSense / agents.length).toFixed(0);
    } else {
        stats.pop.innerText = "EXTINCIÓN";
    }
}

window.addEventListener('resize', resize);
stats.btn.addEventListener('click', init);

resize();
init();
animate();