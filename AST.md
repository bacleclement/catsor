# AST (Abstract Syntax Tree) - How It Works

## What is an AST?

An **Abstract Syntax Tree** is a tree representation of code structure. Instead of seeing code as text, we see it as a structured tree of nodes.

## Example: Code → AST

### Input Code
```typescript
function calculateTotal(items: Item[]): number {
  return items.reduce((sum, item) => sum + item.price, 0);
}

class ShoppingCart {
  items: Item[] = [];
  
  addItem(item: Item) {
    this.items.push(item);
  }
}
```

### AST Structure
```
root
├─ function_declaration (calculateTotal)
│   ├─ identifier: "calculateTotal"
│   ├─ parameters: (items: Item[])
│   └─ body: return_statement
│       └─ call_expression: items.reduce(...)
│
└─ class_declaration (ShoppingCart)
    ├─ identifier: "ShoppingCart"
    ├─ property_declaration: items
    └─ method_definition (addItem)
        ├─ identifier: "addItem"
        ├─ parameters: (item: Item)
        └─ body: expression_statement
            └─ call_expression: this.items.push(...)
```


