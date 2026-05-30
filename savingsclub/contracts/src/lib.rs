#![no_std]
use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, token, Address, Env, Map, Vec,
};

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum ClubState {
    WaitingForMembers = 0,
    InProgress = 1,
    Finished = 2,
}

#[contracttype]
pub enum DataKey {
    Admin,
    Token,
    MaxMembers,
    ContributionAmt,
    Members,
    CurrentRound,
    Contributions,
    State,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    ClubFull = 3,
    AlreadyMember = 4,
    NotInProgress = 5,
    AlreadyContributed = 6,
    NotAllContributed = 7,
    RoundFinished = 8,
}

#[contract]
pub struct ChitFund;

#[contractimpl]
impl ChitFund {
    /// Initializes the rotating savings club with admin, token address, max members, and contribution amount (in stroops)
    pub fn initialize(
        env: Env,
        admin: Address,
        token: Address,
        max_members: u32,
        contribution_amt: i128,
    ) -> Result<(), Error> {
        if env.storage().instance().has(&DataKey::Admin) {
            return Err(Error::AlreadyInitialized);
        }

        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::Token, &token);
        env.storage().instance().set(&DataKey::MaxMembers, &max_members);
        env.storage()
            .instance()
            .set(&DataKey::ContributionAmt, &contribution_amt);
        env.storage()
            .instance()
            .set(&DataKey::Members, &Vec::<Address>::new(&env));
        env.storage().instance().set(&DataKey::CurrentRound, &1u32);
        env.storage().instance().set(
            &DataKey::Contributions,
            &Map::<Address, bool>::new(&env),
        );
        env.storage()
            .instance()
            .set(&DataKey::State, &ClubState::WaitingForMembers);

        Ok(())
    }

    /// Allows a user to join the club, ordered by join sequence.
    pub fn join(env: Env, member: Address) -> Result<(), Error> {
        member.require_auth();

        let state: ClubState = env
            .storage()
            .instance()
            .get(&DataKey::State)
            .ok_or(Error::NotInitialized)?;
        if state != ClubState::WaitingForMembers {
            return Err(Error::ClubFull);
        }

        let mut members: Vec<Address> = env.storage().instance().get(&DataKey::Members).unwrap();
        if members.contains(&member) {
            return Err(Error::AlreadyMember);
        }

        let max_members: u32 = env
            .storage()
            .instance()
            .get(&DataKey::MaxMembers)
            .unwrap();

        members.push_back(member.clone());
        env.storage().instance().set(&DataKey::Members, &members);

        if members.len() == max_members {
            env.storage()
                .instance()
                .set(&DataKey::State, &ClubState::InProgress);
        }

        Ok(())
    }

    /// A member deposits their contribution amount for the current round
    pub fn contribute(env: Env, member: Address) -> Result<(), Error> {
        member.require_auth();

        let state: ClubState = env
            .storage()
            .instance()
            .get(&DataKey::State)
            .ok_or(Error::NotInitialized)?;
        if state != ClubState::InProgress {
            return Err(Error::NotInProgress);
        }

        let members: Vec<Address> = env.storage().instance().get(&DataKey::Members).unwrap();
        if !members.contains(&member) {
            return Err(Error::NotInProgress); // Not a member
        }

        let mut contributions: Map<Address, bool> = env
            .storage()
            .instance()
            .get(&DataKey::Contributions)
            .unwrap();
        if contributions.get(member.clone()).is_some() {
            return Err(Error::AlreadyContributed);
        }

        let token_addr: Address = env.storage().instance().get(&DataKey::Token).unwrap();
        let contribution_amt: i128 = env
            .storage()
            .instance()
            .get(&DataKey::ContributionAmt)
            .unwrap();

        let token_client = token::Client::new(&env, &token_addr);
        token_client.transfer(&member, &env.current_contract_address(), &contribution_amt);

        contributions.set(member, true);
        env.storage()
            .instance()
            .set(&DataKey::Contributions, &contributions);

        Ok(())
    }

    /// Pays out the full pool to the turn's member, and progresses to the next round.
    pub fn payout(env: Env) -> Result<(), Error> {
        let state: ClubState = env
            .storage()
            .instance()
            .get(&DataKey::State)
            .ok_or(Error::NotInitialized)?;
        if state != ClubState::InProgress {
            return Err(Error::NotInProgress);
        }

        let mut contributions: Map<Address, bool> = env
            .storage()
            .instance()
            .get(&DataKey::Contributions)
            .unwrap();
        let members: Vec<Address> = env.storage().instance().get(&DataKey::Members).unwrap();
        
        let mut all_paid = true;
        for member in members.iter() {
            if contributions.get(member).is_none() {
                all_paid = false;
                break;
            }
        }

        if !all_paid {
            return Err(Error::NotAllContributed);
        }

        let current_round: u32 = env
            .storage()
            .instance()
            .get(&DataKey::CurrentRound)
            .unwrap();

        // Round index is 1-based, members index is 0-based
        let recipient = members.get((current_round - 1) as u32).unwrap();

        let token_addr: Address = env.storage().instance().get(&DataKey::Token).unwrap();
        let contribution_amt: i128 = env
            .storage()
            .instance()
            .get(&DataKey::ContributionAmt)
            .unwrap();

        let total_pool = contribution_amt * (members.len() as i128);

        let token_client = token::Client::new(&env, &token_addr);
        token_client.transfer(&env.current_contract_address(), &recipient, &total_pool);

        contributions = Map::new(&env);
        env.storage()
            .instance()
            .set(&DataKey::Contributions, &contributions);
        env.storage()
            .instance()
            .set(&DataKey::CurrentRound, &(current_round + 1));

        let max_members: u32 = env
            .storage()
            .instance()
            .get(&DataKey::MaxMembers)
            .unwrap();
        if current_round >= max_members {
            env.storage()
                .instance()
                .set(&DataKey::State, &ClubState::Finished);
        }

        Ok(())
    }

    // --- Read functions ---

    pub fn get_info(env: Env) -> (ClubState, u32, i128, u32, u32) {
        let state: ClubState = env.storage().instance().get(&DataKey::State).unwrap_or(ClubState::WaitingForMembers);
        let max_members: u32 = env.storage().instance().get(&DataKey::MaxMembers).unwrap_or(0);
        let contribution_amt: i128 = env.storage().instance().get(&DataKey::ContributionAmt).unwrap_or(0);
        let current_round: u32 = env.storage().instance().get(&DataKey::CurrentRound).unwrap_or(1);
        let members: Vec<Address> = env.storage().instance().get(&DataKey::Members).unwrap_or(Vec::new(&env));
        (state, max_members, contribution_amt, current_round, members.len())
    }

    pub fn has_contributed(env: Env, member: Address) -> bool {
        let contributions: Map<Address, bool> = env
            .storage()
            .instance()
            .get(&DataKey::Contributions)
            .unwrap_or(Map::new(&env));
        contributions.get(member).unwrap_or(false)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::{testutils::Address as _, Address, Env};

    #[test]
    fn test_initialize_and_join() {
        let env = Env::default();
        let contract_id = env.register_contract(None, ChitFund);
        let client = ChitFundClient::new(&env, &contract_id);

        let admin = Address::generate(&env);
        let token = Address::generate(&env);
        
        env.mock_all_auths();
        
        client.initialize(&admin, &token, &3, &100_000_000);
        
        let (state, max, amt, _round, count) = client.get_info();
        assert_eq!(state, ClubState::WaitingForMembers);
        assert_eq!(max, 3);
        assert_eq!(amt, 100_000_000);
        assert_eq!(count, 0);

        let user1 = Address::generate(&env);
        client.join(&user1);
        let (_, _, _, _, count) = client.get_info();
        assert_eq!(count, 1);
    }

    #[test]
    #[should_panic(expected = "Error(Contract, #1)")]
    fn test_double_init() {
        let env = Env::default();
        let contract_id = env.register_contract(None, ChitFund);
        let client = ChitFundClient::new(&env, &contract_id);

        let admin = Address::generate(&env);
        let token = Address::generate(&env);
        
        env.mock_all_auths();
        
        client.initialize(&admin, &token, &3, &100_000_000);
        client.initialize(&admin, &token, &3, &100_000_000);
    }
}
