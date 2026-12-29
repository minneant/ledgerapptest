export default function AccountFilter({ title, search, onSearch, options, selected, setSelected, groups }) {
  const toggleAccount = (list, setList, name) => {
    if (list.includes(name)) {
      setList(list.filter((item) => item !== name));
    } else {
      setList([...list, name]);
    }
  };

  const hasAllSelected = (list, names) =>
    names.length > 0 && names.every((name) => list.includes(name));

  const toggleGroup = (list, setList, names) => {
    if (names.length === 0) return;
    if (hasAllSelected(list, names)) {
      setList(list.filter((item) => !names.includes(item)));
      return;
    }
    const merged = new Set(list);
    names.forEach((name) => merged.add(name));
    setList(Array.from(merged));
  };

  return (
    <div className="account-filter">
      <strong>{title}</strong>
      <input aria-label={title + " 검색"} placeholder="검색" value={search} onChange={(event) => onSearch(event.target.value)} />
      <div className="account-groups">
        {groups.map(([label, names]) => (
          <button type="button" key={label}
            className={hasAllSelected(selected, names) ? "quick-btn active" : "quick-btn"}
            onClick={() => toggleGroup(selected, setSelected, names)}>
            {label}
          </button>
        ))}
      </div>
      <div className="account-options">
        {options.map((name) => (
          <label key={name}>
            <input type="checkbox" checked={selected.includes(name)}
              onChange={() => toggleAccount(selected, setSelected, name)} />{" "}{name}
          </label>
        ))}
      </div>
    </div>
  );
}
