/** Whether a team's name already says its lane, as the generated names do ("Alpha · Flying"), so
 *  Review leaves out "in Alpha" (LE audit 2, W6). A player's own name that only starts with the
 *  lane's word ("Alphabet", "Alpha strike") still gets the lane. */
export function teamNameSaysLane(name: string, laneName: string): boolean {
  return name === laneName || name.startsWith(`${laneName} · `)
}
