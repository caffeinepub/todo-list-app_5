import Array "mo:core/Array";
import Order "mo:core/Order";
import Runtime "mo:core/Runtime";

actor {
  type Todo = {
    id : Nat;
    text : Text;
    completed : Bool;
  };

  module Todo {
    public func compare(todo1 : Todo, todo2 : Todo) : Order.Order {
      Nat.compare(todo1.id, todo2.id);
    };
  };

  var nextId = 0;
  var todos : [Todo] = [];

  public shared ({ caller }) func addTodo(text : Text) : async Nat {
    let id = nextId;
    nextId += 1;
    let todo : Todo = {
      id;
      text;
      completed = false;
    };
    todos := todos.concat([todo]);
    id;
  };

  public query ({ caller }) func getTodos() : async [Todo] {
    todos;
  };

  public shared ({ caller }) func toggleCompleted(id : Nat) : async () {
    var found = false;
    todos := todos.map(
      func(todo) {
        if (todo.id == id) {
          found := true;
          {
            id = todo.id;
            text = todo.text;
            completed = not todo.completed;
          };
        } else { todo };
      }
    );
    if (not found) { Runtime.trap("Todo not found.") };
  };

  public shared ({ caller }) func deleteTodo(id : Nat) : async () {
    let initialSize = todos.size();
    todos := todos.filter(func(todo) { todo.id != id });
    if (todos.size() == initialSize) {
      Runtime.trap("Todo not found.");
    };
  };
};
