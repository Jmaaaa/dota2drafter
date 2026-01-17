let radiant = [];
let dire = [];
const search_input = document.getElementById("search-in");
const hero_cards = document.getElementsByClassName("hero-card");
const card_area = document.getElementById("icons");
const radiant_cards = document.getElementsByClassName("radiant");
const dire_cards = document.getElementsByClassName("dire");
const team_area = document.getElementById("team-area");
const table_items = document.getElementsByTagName("td");
const rec_card_container = document.getElementById("rec-cards");
let radiant_matchups = [];
let dire_matchups = [];

init();

function init() {
    search_input.disabled = false;
    
    search_input.addEventListener("input", ()=> {
        const query = search_input.value.toLowerCase();
        for(card of hero_cards){
            if(query !== "" && !card.children[0].alt.toLowerCase().replace(/[' -]/g, "").includes(query.replace(/[' -]/g, ""))){
                card.classList.add("disabled");
            }
            else{
                card.classList.remove("disabled");
            }
        }
    });

    card_area.addEventListener("click", (e)=>{
        const card = e.target.closest(".hero-card");
        if(!card) return;
        if(e.target.classList.contains("overlay-left")){
            add_hero(radiant,card,radiant_cards);
        }
        else if (e.target.classList.contains("overlay-right")){
            add_hero(dire,card,dire_cards);
        }
    });

    team_area.addEventListener("click", (e)=>{
        const card = e.target.closest("th.dire,th.radiant");
        if(!card) return;
        const team = card.id[0];
        const index = parseInt(card.id[1]);

        if(team === "r"){
            remove_hero(radiant, index, radiant_cards);
        }
        else if(team === "d"){
            remove_hero(dire, index, dire_cards);
        }
        
    });
    
    rec_card_container.addEventListener("click", (e)=>{
        const card = [...hero_cards].find(hc => hc.children[0].src == e.target.closest(".hero-card").children[0].src);
        if(!card) return;
        
        add_hero(radiant,card,radiant_cards);
    });

}

function add_hero(team, card, cards){
    const id = card.id;
    const link = card.children[0].src;
    const len = team.length;
    if(team.includes(id)) return;
        if(len<5){
            const hero = {
                id: id, 
                data: null
            } 
            api_call(id).then(data => {hero.data = data; update_matchups();});
            team.push(hero);
            cards[len].children[0].src = link;
            card.classList.add("disabled");
        }
}

function remove_hero(team, index, cards){
    const id = team[index].id;
    for( let i = 0; i < hero_cards.length; i++){
        if(hero_cards[i].id === id){
            hero_cards[i].classList.remove("disabled");
            for(j = index; j < team.length-1; j++){
                cards[j].children[0].src = cards[j+1].children[0].src;
            }
            cards[team.length-1].children[0].src="empty.png";
            team.splice(index, 1);
            update_matchups();
        }
    }
}

async function api_call(id){
    try{
        const res = await fetch(`https://api.opendota.com/api/heroes/${id}/matchups`);
        const data = await res.json();
        return data;

    } catch(err){
        console.error("API error:", err);
    }
}

function update_matchups(){
    let sum = 0;
    let n = 0;
    for(let i = 0; i < 5; i++){
        for(let j = 0; j < 5; j++){
            if(i >= radiant.length || j >= dire.length){
                table_items[i*5+j].textContent = "";
                continue;
            }
            const matchup = dire[j].data.find(h => h.hero_id == radiant[i].id);
            if(matchup){
                const {games_played, wins} = matchup;
                const winrate = 1-wins/games_played;
                sum += winrate;
                n++;
                table_items[i*5+j].textContent = `${((winrate)*100).toFixed(2)}%`;
            }
        }
    }
    const winrate_text = document.getElementById("win-avg");
    winrate_text.textContent = `${((sum/n)*100).toFixed(2)}%`

    const rec_cards = document.getElementById("rec-cards").children;
    let recs = []
    
    for(let id = 0; id < 146; id++){
        let r_sum = 0;
        for(let i = 0; i < dire.length; i++){
            if(id == dire[i].id || radiant.find(rh=> rh.id == id)){
                r_sum = 0;
                break;
            }
            const matchup = dire[i].data.find(h => h.hero_id == id)
            if(!matchup) break; 
            const {games_played, wins} = matchup;
            const winrate = wins/games_played;
            r_sum += winrate;
        }
        if(r_sum === 0) continue;
        r_avg = 1-r_sum/dire.length;
        for(let i = 0; i < rec_cards.length; i++){
            if(recs.length > i && r_avg < recs[i][1]){
                continue;
            }
            else{
                recs[i] = [id,r_avg];
                break;
            }
        }
    }
    for(let i = 0; i < rec_cards.length; i++){
        if(i < recs.length){
            const img_url = document.getElementById(recs[i][0]).children[0].src;
            rec_cards[i].children[0].src = img_url;
        }
        else{
            rec_cards[i].children[0].src = "empty.png";
        }
    }


}